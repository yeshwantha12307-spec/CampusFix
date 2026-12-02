import { Session, User as SupabaseAuthUser, AuthChangeEvent } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase';
import {
  CanonicalRole,
  normalizeCanonicalRole,
  toUiRole,
} from '../../lib/permissions';
import { User } from '../../types';

export interface AuthenticatedProfileResult {
  user: User | null;
  canonicalRole: CanonicalRole;
  collegeId: string | null;
  departmentId: string | null;
  responsibleTeamId: string | null;
  profileMissing: boolean;
  error?: string;
}

export interface SignUpStudentInput {
  fullName: string;
  email: string;
  password: string;
  registerNumber?: string;
  academicYear?: string;
}

export interface SignUpStudentResult {
  needsEmailVerification: boolean;
  email: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Optional comma-separated institutional email domain allowlist configured via Vite env.
 * Example: VITE_ALLOWED_EMAIL_DOMAINS=mamcet.com,mamcet.org.in
 */
export function getAllowedEmailDomains(): string[] {
  const raw = (import.meta.env as Record<string, string | undefined>).VITE_ALLOWED_EMAIL_DOMAINS || '';
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
}

export function validateInstitutionalEmail(email: string): { valid: boolean; error?: string } {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
    return { valid: false, error: 'Please enter a valid institutional email address.' };
  }

  const allowedDomains = getAllowedEmailDomains();
  if (allowedDomains.length > 0) {
    const domain = trimmed.split('@')[1] || '';
    const isAllowed = allowedDomains.some(
      (allowed) => domain === allowed || domain.endsWith(`.${allowed}`)
    );
    if (!isAllowed) {
      return {
        valid: false,
        error: `Registration is restricted to approved institutional domains (${allowedDomains.join(', ')}).`,
      };
    }
  }

  return { valid: true };
}

/**
 * Maps a database row from `public.users` + `auth.users` into the app User model.
 * Never reads privileged role or college membership from client-editable auth user_metadata.
 */
function mapDatabaseUserRecord(
  authUser: SupabaseAuthUser,
  dbRow: Record<string, unknown>
): AuthenticatedProfileResult {
  const rawRole = typeof dbRow.role === 'string' ? dbRow.role : null;
  const canonicalRole = normalizeCanonicalRole(rawRole);
  const uiRole = toUiRole(canonicalRole);

  const collegeId =
    typeof dbRow.college_id === 'string' ? dbRow.college_id : null;
  const departmentId =
    typeof dbRow.department_id === 'string' ? dbRow.department_id : null;
  const responsibleTeamId =
    typeof dbRow.responsible_team_id === 'string' ? dbRow.responsible_team_id : null;

  const displayName =
    (typeof dbRow.full_name === 'string' && dbRow.full_name.trim()) ||
    (typeof dbRow.name === 'string' && dbRow.name.trim()) ||
    (typeof authUser.user_metadata?.full_name === 'string' &&
      authUser.user_metadata.full_name.trim()) ||
    authUser.email?.split('@')[0] ||
    'CampusFix User';

  const dbUserId =
    typeof dbRow.id === 'string' && dbRow.id.trim() ? dbRow.id : authUser.id;

  const mappedUser: User = {
    id: dbUserId,
    tenantId: collegeId || undefined,
    name: displayName,
    email:
      (typeof dbRow.email === 'string' && dbRow.email) ||
      authUser.email ||
      '',
    role: uiRole,
    department:
      (typeof dbRow.department === 'string' && dbRow.department) ||
      (typeof dbRow.department_name === 'string' && dbRow.department_name) ||
      undefined,
    registerNumber:
      typeof dbRow.register_number === 'string' ? dbRow.register_number : undefined,
    employeeId:
      typeof dbRow.employee_id === 'string' ? dbRow.employee_id : undefined,
    designation:
      typeof dbRow.designation === 'string' ? dbRow.designation : undefined,
    year:
      (typeof dbRow.academic_year === 'string' && dbRow.academic_year) ||
      (typeof dbRow.year === 'string' && dbRow.year) ||
      undefined,
    phone: typeof dbRow.phone === 'string' ? dbRow.phone : undefined,
    avatar:
      typeof dbRow.avatar_url === 'string' ? dbRow.avatar_url : undefined,
  };

  return {
    user: mappedUser,
    canonicalRole,
    collegeId,
    departmentId,
    responsibleTeamId,
    profileMissing: false,
  };
}

/**
 * Fetches the authenticated user's profile from `public.users` bound to `auth.uid()`.
 * Never trusts client-provided roles or falls back to demo users.
 */
const SAFE_USER_COLUMNS =
  'id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at, updated_at';

export async function fetchAuthenticatedUserProfile(
  authUser: SupabaseAuthUser
): Promise<AuthenticatedProfileResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      user: null,
      canonicalRole: 'STUDENT',
      collegeId: null,
      departmentId: null,
      responsibleTeamId: null,
      profileMissing: true,
      error: 'Supabase client is not configured.',
    };
  }

  if (!authUser.email_confirmed_at) {
    return {
      user: null,
      canonicalRole: 'STUDENT',
      collegeId: null,
      departmentId: null,
      responsibleTeamId: null,
      profileMissing: false,
      error: 'Please verify your institutional email address before accessing CampusFix.',
    };
  }

  const { data: byIdData, error: byIdError } = await client
    .from('users')
    .select(SAFE_USER_COLUMNS)
    .eq('id', authUser.id)
    .maybeSingle();

  let resolvedData = byIdData;
  let resolvedError = byIdError;

  // Compatibility fallback for pre-seeded `public.users` rows linked by verified email
  if (!resolvedData && !resolvedError && authUser.email) {
    const emailFallback = await client
      .from('users')
      .select(SAFE_USER_COLUMNS)
      .ilike('email', authUser.email)
      .maybeSingle();

    resolvedData = emailFallback.data;
    resolvedError = emailFallback.error;
  }

  if (resolvedError) {
    return {
      user: null,
      canonicalRole: 'STUDENT',
      collegeId: null,
      departmentId: null,
      responsibleTeamId: null,
      profileMissing: false,
      error: `Failed to load user profile from database (${resolvedError.code || 'error'}): ${resolvedError.message}`,
    };
  }

  if (!resolvedData) {
    return {
      user: null,
      canonicalRole: 'STUDENT',
      collegeId: null,
      departmentId: null,
      responsibleTeamId: null,
      profileMissing: true,
      error:
        'Your account is authenticated, but no corresponding profile record exists in public.users yet. Contact your college administrator or complete institutional onboarding.',
    };
  }

  const record = resolvedData as Record<string, unknown>;
  if (record.is_active === false) {
    return {
      user: null,
      canonicalRole: 'STUDENT',
      collegeId: null,
      departmentId: null,
      responsibleTeamId: null,
      profileMissing: false,
      error:
        'Your CampusFix account has been deactivated by an administrator. Please contact your IT Admin.',
    };
  }

  return mapDatabaseUserRecord(authUser, record);
}

export async function loginWithPassword(email: string, password: string): Promise<Session> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Please check .env.local.');
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password) {
    throw new Error('Password is required.');
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: trimmedEmail,
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes('email not confirmed')) {
      throw new Error(
        'Please verify your email address before signing in. Check your inbox for the confirmation link.'
      );
    }
    throw new Error(error.message);
  }

  if (!data.session) {
    throw new Error('Login succeeded but no active session was returned.');
  }

  return data.session;
}

/**
 * Registers a new student account via Supabase Auth.
 * Never accepts or sends privileged roles or arbitrary college_id from the browser;
 * database triggers/policies must assign the default STUDENT role server-side.
 */
export async function registerStudent(
  input: SignUpStudentInput
): Promise<SignUpStudentResult> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Please check .env.local.');
  }

  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new Error('Please enter your full name.');
  }

  const emailCheck = validateInstitutionalEmail(input.email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.error);
  }

  if (input.password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const email = input.email.trim().toLowerCase();
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;

  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: fullName,
        register_number: input.registerNumber?.trim() || undefined,
        academic_year: input.academicYear?.trim() || undefined,
      },
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('already registered')) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }
    if (lower.includes('chk_email_domain') || lower.includes('@mamcet.com')) {
      throw new Error(
        'Database policy currently restricts registration to @mamcet.com institutional email addresses.'
      );
    }
    throw new Error(error.message);
  }

  // Supabase returns an empty identities array for duplicate unconfirmed/obfuscated signups
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('An account with this email already exists. Please sign in or reset your password.');
  }

  return {
    needsEmailVerification: !data.session,
    email,
  };
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }

  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }

  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(trimmed)) {
    throw new Error('Please enter a valid email address.');
  }

  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;

  const { error } = await client.auth.resetPasswordForEmail(trimmed, {
    redirectTo,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateAuthenticatedPassword(newPassword: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }

  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message);
  }
}

export async function logoutFromSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client.auth.getSession();
  if (error) {
    throw new Error(error.message);
  }
  return data.session;
}

export function subscribeToAuthChanges(
  callback: (event: AuthChangeEvent, session: Session | null) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const { data } = client.auth.onAuthStateChange(callback);
  return () => {
    data.subscription.unsubscribe();
  };
}
