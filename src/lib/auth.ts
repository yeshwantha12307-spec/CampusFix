// ==============================================================================
// CAMPUSFIX AI — AUTHENTICATION & ROLE-BASED ACCESS CONTROL
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import { User, UserRole, ProblemTicket } from '@/types';
import { INSTITUTION } from './constants';

export const MANDATORY_DOMAIN = INSTITUTION.domain; // 'mamcet.com'

/**
 * Validates whether an email strictly belongs to the official @mamcet.com domain.
 * Frontend AND backend validation must use this exact logic.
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
 * Role-based permission checks
 */
export function canManageAllProblems(role: UserRole): boolean {
  return role === 'IT_ADMIN' || role === 'SUPER_ADMIN';
}

export function canAssignStaff(role: UserRole): boolean {
  return role === 'IT_ADMIN' || role === 'SUPER_ADMIN';
}

export function canWorkOnProblem(role: UserRole, ticket: ProblemTicket, user: User): boolean {
  if (role === 'IT_ADMIN' || role === 'SUPER_ADMIN') return true;
  if (ticket.assignedStaffId === user.id) return true;
  if (role === 'RESPONSIBLE_STAFF' || role === 'TECHNICIAN') {
    // If user's team matches ticket's responsible team
    if (user.responsibleTeamId && user.responsibleTeamId === ticket.responsibleTeamId) {
      return true;
    }
  }
  return false;
}

/**
 * NON-NEGOTIABLE BUSINESS RULE:
 * ONLY the original reporter can confirm the resolution of a ticket.
 * Admins, technicians, and staff CANNOT force-confirm or close without reporter.
 */
export function canConfirmResolution(ticket: ProblemTicket, currentUserId: string): boolean {
  if (!ticket || !currentUserId) return false;
  return ticket.reporterId === currentUserId;
}

export function canViewAuditLogs(role: UserRole): boolean {
  return role === 'IT_ADMIN' || role === 'SUPER_ADMIN';
}

export function canManageLocations(role: UserRole): boolean {
  return role === 'IT_ADMIN' || role === 'SUPER_ADMIN';
}

export function canManageRoutingRules(role: UserRole): boolean {
  return role === 'IT_ADMIN' || role === 'SUPER_ADMIN';
}

/**
 * Storage key for active session
 */
const AUTH_STORAGE_KEY = 'campusfix_active_user';

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setStoredUser(user: User | null): void {
  if (typeof window === 'undefined') return;
  if (!user) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } else {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  }
}

/**
 * Automatic role-based login routing (Section 4)
 */
export function getRoleDashboardPath(role: UserRole): string {
  switch (role) {
    case 'IT_ADMIN':
    case 'SUPER_ADMIN':
      return '/dashboard/admin';
    case 'TECHNICIAN':
    case 'RESPONSIBLE_STAFF':
      return '/dashboard/staff';
    case 'STUDENT':
    case 'FACULTY':
    default:
      return '/dashboard';
  }
}

/**
 * Checks if user is active, verified, and strictly on @mamcet.com domain
 */
export function isUserVerified(user: User | null): boolean {
  if (!user) return false;
  return user.isEmailVerified === true && validateMamcetDomain(user.email).isValid;
}
