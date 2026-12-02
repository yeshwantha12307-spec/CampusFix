import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Session, User as SupabaseAuthUser } from '@supabase/supabase-js';
import { getSupabaseConfigStatus } from '../lib/supabase';
import { CanonicalRole, toUiRole } from '../lib/permissions';
import {
  fetchAuthenticatedUserProfile,
  getCurrentSession,
  loginWithPassword,
  logoutFromSupabase,
  registerStudent,
  requestPasswordReset,
  resendVerificationEmail,
  SignUpStudentInput,
  SignUpStudentResult,
  subscribeToAuthChanges,
  updateAuthenticatedPassword,
} from '../services/supabase/authService';
import { User, UserRole } from '../types';

interface AuthContextValue {
  isSupabaseMode: boolean;
  session: Session | null;
  authUser: SupabaseAuthUser | null;
  profile: User | null;
  canonicalRole: CanonicalRole;
  uiRole: UserRole;
  collegeId: string | null;
  departmentId: string | null;
  responsibleTeamId: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  profileMissing: boolean;
  authError: string | null;
  sessionExpiredNotice: string | null;
  isPasswordRecovery: boolean;
  signIn: (email: string, password: string) => Promise<CanonicalRole>;
  signUpStudent: (input: SignUpStudentInput) => Promise<SignUpStudentResult>;
  resendVerification: (email: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  completePasswordRecovery: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthMessages: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isSupabaseMode = getSupabaseConfigStatus().isConfigured;

  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<User | null>(null);
  const [canonicalRole, setCanonicalRole] = useState<CanonicalRole>('STUDENT');
  const [collegeId, setCollegeId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [responsibleTeamId, setResponsibleTeamId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseMode);
  const [profileMissing, setProfileMissing] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const explicitSignOutRef = useRef<boolean>(false);
  const hadActiveSessionRef = useRef<boolean>(false);

  const clearProfileState = useCallback(() => {
    setProfile(null);
    setCanonicalRole('STUDENT');
    setCollegeId(null);
    setDepartmentId(null);
    setResponsibleTeamId(null);
    setProfileMissing(false);
  }, []);

  const loadProfileForSession = useCallback(
    async (activeSession: Session | null): Promise<CanonicalRole> => {
      if (!activeSession?.user) {
        clearProfileState();
        return 'STUDENT';
      }

      const result = await fetchAuthenticatedUserProfile(activeSession.user);
      if (result.error) {
        setAuthError(result.error);
      } else {
        setAuthError(null);
      }

      setProfile(result.user);
      setCanonicalRole(result.canonicalRole);
      setCollegeId(result.collegeId);
      setDepartmentId(result.departmentId);
      setResponsibleTeamId(result.responsibleTeamId);
      setProfileMissing(result.profileMissing);
      return result.canonicalRole;
    },
    [clearProfileState]
  );

  useEffect(() => {
    if (!isSupabaseMode) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const initialize = async () => {
      setIsLoading(true);
      try {
        const current = await getCurrentSession();
        if (!isMounted) return;
        setSession(current);
        hadActiveSessionRef.current = Boolean(current);
        await loadProfileForSession(current);
      } catch (err: unknown) {
        if (!isMounted) return;
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify authentication session.'
        );
        clearProfileState();
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void initialize();

    const unsubscribe = subscribeToAuthChanges((event, nextSession) => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }

      if (event === 'SIGNED_OUT') {
        if (hadActiveSessionRef.current && !explicitSignOutRef.current) {
          setSessionExpiredNotice(
            'Your session has expired. Please sign in again to continue.'
          );
        }
        explicitSignOutRef.current = false;
        hadActiveSessionRef.current = false;
        setSession(null);
        clearProfileState();
        setIsLoading(false);
        return;
      }

      setSession(nextSession);
      hadActiveSessionRef.current = Boolean(nextSession);
      setSessionExpiredNotice(null);

      if (nextSession) {
        setIsLoading(true);
        void loadProfileForSession(nextSession).finally(() => {
          if (isMounted) setIsLoading(false);
        });
      } else {
        clearProfileState();
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isSupabaseMode, loadProfileForSession, clearProfileState]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<CanonicalRole> => {
      setAuthError(null);
      setSessionExpiredNotice(null);
      setIsLoading(true);
      try {
        const newSession = await loginWithPassword(email, password);
        setSession(newSession);
        hadActiveSessionRef.current = true;
        const loadedRole = await loadProfileForSession(newSession);
        return loadedRole;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Authentication failed.';
        setAuthError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [loadProfileForSession]
  );

  const signUpStudent = useCallback(
    async (input: SignUpStudentInput): Promise<SignUpStudentResult> => {
      setAuthError(null);
      return registerStudent(input);
    },
    []
  );

  const resendVerification = useCallback(async (email: string): Promise<void> => {
    setAuthError(null);
    await resendVerificationEmail(email);
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    setAuthError(null);
    await requestPasswordReset(email);
  }, []);

  const completePasswordRecovery = useCallback(async (newPassword: string): Promise<void> => {
    setAuthError(null);
    await updateAuthenticatedPassword(newPassword);
    setIsPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    explicitSignOutRef.current = true;
    setAuthError(null);
    setSessionExpiredNotice(null);
    setIsPasswordRecovery(false);
    await logoutFromSupabase();
    setSession(null);
    clearProfileState();
  }, [clearProfileState]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (!session) return;
    setIsLoading(true);
    try {
      await loadProfileForSession(session);
    } finally {
      setIsLoading(false);
    }
  }, [session, loadProfileForSession]);

  const clearAuthMessages = useCallback(() => {
    setAuthError(null);
    setSessionExpiredNotice(null);
  }, []);

  const uiRole = toUiRole(canonicalRole);
  const isAuthenticated = isSupabaseMode
    ? Boolean(session && profile && !profileMissing)
    : true;

  return (
    <AuthContext.Provider
      value={{
        isSupabaseMode,
        session,
        authUser: session?.user ?? null,
        profile,
        canonicalRole,
        uiRole,
        collegeId,
        departmentId,
        responsibleTeamId,
        isAuthenticated,
        isLoading,
        profileMissing,
        authError,
        sessionExpiredNotice,
        isPasswordRecovery,
        signIn,
        signUpStudent,
        resendVerification,
        sendPasswordReset,
        completePasswordRecovery,
        signOut,
        refreshProfile,
        clearAuthMessages,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
