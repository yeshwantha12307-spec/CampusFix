// ==============================================================================
// CAMPUSFIX AI — MAMCET INSTITUTIONAL AUTHENTICATION PORTAL
// Google Workspace SSO (@mamcet.com) + Institutional Server Auth
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { INSTITUTION } from '@/lib/constants';
import {
  validateMamcetDomain,
  setStoredUser,
  getRoleDashboardPath,
  inferRoleFromMamcetEmail,
} from '@/lib/auth';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { UserRole } from '@/types';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'signin' | 'register'>('signin');
  const [redirectTarget, setRedirectTarget] = useState<string>('');

  // Sign in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Register state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('STUDENT');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regVerificationStep, setRegVerificationStep] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const hashParams = window.location.hash.startsWith('#')
        ? new URLSearchParams(window.location.hash.slice(1))
        : null;

      const errCode = params.get('error') || hashParams?.get('error');
      const errDesc =
        params.get('error_description') || hashParams?.get('error_description');
      const redir = params.get('redirect') || '';
      if (redir.startsWith('/') && !redir.startsWith('//')) {
        setRedirectTarget(redir);
      }

      if (errCode === 'invalid_domain' || errCode === 'domain_restricted') {
        setError(
          errDesc ||
            'Access denied: Only official @mamcet.com Google accounts are permitted. Personal accounts (such as @gmail.com) are blocked and signed out automatically.'
        );
      } else if (errCode === 'auth_failed' || errCode === 'oauth_failed') {
        setError(
          errDesc
            ? `Google authentication failed: ${errDesc}`
            : 'Google authentication could not be completed. Please try again using your official @mamcet.com Google Workspace account.'
        );
      } else if (errCode === 'unverified_email') {
        setError(
          errDesc ||
            'Your @mamcet.com institutional email requires verification before accessing the portal.'
        );
      } else if (errDesc) {
        setError(errDesc);
      }
    }

    // Check active server session
    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user) {
            const normalized = {
              ...data.user,
              role: inferRoleFromMamcetEmail(data.user.email, data.user.role),
            };
            setStoredUser(normalized);
            router.replace(getRoleDashboardPath(normalized.role));
          }
        }
      } catch {
        // Stay on login page
      }
    };
    checkSession();
  }, [router]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      setError(
        'Google Workspace SSO requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to be configured.'
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      if (redirectTarget) {
        callbackUrl.searchParams.set('next', redirectTarget);
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            hd: 'mamcet.com',
            prompt: 'select_account',
          },
        },
      });

      if (oauthError) {
        setGoogleLoading(false);
        setError(oauthError.message || 'Unable to launch MAMCET Google Sign-In.');
      }
    } catch {
      setGoogleLoading(false);
      setError('Failed to connect to Google authentication service.');
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const validation = validateMamcetDomain(email);
    if (!validation.isValid) {
      setError(
        validation.error ||
          'Please use your official MAMCET email address ending with @mamcet.com.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok || !data.success) {
        setError(
          data.error || 'Authentication failed. Please check your credentials.'
        );
        return;
      }

      const user = {
        ...data.user,
        role: inferRoleFromMamcetEmail(data.user.email, data.user.role),
      };
      setStoredUser(user);
      const defaultDest = getRoleDashboardPath(user.role);
      const targetDashboard =
        user.role === 'ADMIN'
          ? redirectTarget.startsWith('/admin')
            ? redirectTarget
            : '/admin'
          : redirectTarget && !redirectTarget.startsWith('/admin')
          ? redirectTarget
          : defaultDest;
      setSuccessMsg(
        `Welcome, ${user.fullName} (${user.role}). Routing to your portal...`
      );

      router.replace(targetDashboard);
      router.refresh();
    } catch {
      setLoading(false);
      setError('Unable to reach CampusFix authentication server.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!regFullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    const validation = validateMamcetDomain(regEmail);
    if (!validation.isValid) {
      setError(
        validation.error ||
          'Please use your official MAMCET email address ending with @mamcet.com.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail,
          fullName: regFullName,
          role: regRole,
          password: regPassword,
        }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok || !data.success) {
        setError(data.error || 'Registration failed.');
        return;
      }

      if (data.autoActivated && data.user) {
        const user = {
          ...data.user,
          role: inferRoleFromMamcetEmail(data.user.email, data.user.role),
        };
        setStoredUser(user);
        router.replace(getRoleDashboardPath(user.role));
        router.refresh();
        return;
      }

      if (data.requiresEmailLink) {
        setSuccessMsg(data.message);
        return;
      }

      setRegVerificationStep(true);
      setSuccessMsg(
        data.message ||
          `Verification code sent to ${regEmail}. Please enter the 6-digit code.`
      );
      if (data.simulatedCode) {
        setVerificationCode(data.simulatedCode);
      }
    } catch {
      setLoading(false);
      setError('Registration service encountered a network error.');
    }
  };

  const handleVerifyAndComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!verificationCode || verificationCode.trim().length < 4) {
      setError('Please enter a valid verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail,
          code: verificationCode.trim(),
        }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok || !data.success) {
        setError(data.error || 'Verification code is invalid or expired.');
        return;
      }

      const user = {
        ...data.user,
        role: inferRoleFromMamcetEmail(data.user.email, data.user.role),
      };
      setStoredUser(user);
      const targetDashboard = getRoleDashboardPath(user.role);
      setSuccessMsg(
        `MAMCET institutional email verified successfully! Activating account as ${user.role}...`
      );

      router.replace(targetDashboard);
      router.refresh();
    } catch {
      setLoading(false);
      setError('Verification failed. Please retry.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="w-full max-w-md bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-xl overflow-hidden animate-fade-in-up">
          {/* Institutional Card Header */}
          <div className="bg-[#0B1B3D] text-white px-5 py-4 text-center border-b-4 border-[#A6192E]">
            <div className="relative w-11 h-12 mx-auto mb-2">
              <Image
                src={INSTITUTION.logoUrl}
                alt="MAMCET Crest"
                fill
                sizes="44px"
                className="object-contain"
              />
            </div>
            <h1 className="text-sm sm:text-base font-extrabold uppercase font-serif tracking-tight leading-tight">
              M.A.M. College of Engineering &amp; Technology
            </h1>
            <p className="text-[11px] font-bold text-red-300 uppercase tracking-wide mt-0.5">
              Department of Information Technology
            </p>
            <div className="mt-1.5 text-[10px] text-slate-300 bg-white/10 py-0.5 px-2.5 rounded-full inline-block">
              CampusFix AI Authentication Portal
            </div>
          </div>

          {/* Institutional Email Notice */}
          <div className="bg-slate-50/90 border-b border-slate-200 px-4 py-2 flex items-center space-x-2 text-[11px] text-slate-700">
            <Shield className="w-3.5 h-3.5 text-[#0B1B3D] shrink-0" />
            <span>
              Restricted strictly to official{' '}
              <span className="font-mono font-semibold text-[#0B1B3D]">
                @{INSTITUTION.domain}
              </span>{' '}
              Google Workspace accounts.
            </span>
          </div>

          {/* Alerts */}
          {error && (
            <div className="mx-4 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start space-x-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mx-4 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-start space-x-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="min-w-0 break-words">{successMsg}</span>
            </div>
          )}

          {/* Primary MAMCET Google Workspace SSO */}
          <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-slate-100 space-y-2.5">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-50 text-[#0B1B3D] font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#0B1B3D]/20 hover:border-[#0B1B3D] shadow-xs hover:shadow-md transition-all duration-150 active:scale-[0.99] cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.21 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01C.37 7.43 0 8.88 0 11.65s.37 4.22 1.01 5.5l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24z"
                />
              </svg>
              <span>
                {googleLoading
                  ? 'Connecting to Google Workspace...'
                  : 'Continue with MAMCET Google (@mamcet.com)'}
              </span>
            </button>
            <p className="text-[10px] text-center text-slate-500">
              Automatic Student, Faculty, or Admin portal routing on sign-in.
            </p>
          </div>

          {/* Tab Selector for Institutional Email Credentials */}
          <div className="grid grid-cols-2 border-b border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`py-2.5 text-center transition-colors cursor-pointer ${
                tab === 'signin'
                  ? 'border-b-2 border-[#A6192E] text-[#0B1B3D] bg-slate-50'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Email Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`py-2.5 text-center transition-colors cursor-pointer ${
                tab === 'register'
                  ? 'border-b-2 border-[#A6192E] text-[#0B1B3D] bg-slate-50'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register Account
            </button>
          </div>

          {/* Form Body */}
          <div className="p-4 sm:p-5">
            {tab === 'signin' ? (
              <form onSubmit={handleSignIn} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Official MAMCET Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="username@mamcet.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full text-xs pl-9 pr-11 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs py-2.5 rounded-lg shadow-sm hover:shadow-md transition-all duration-150 active:scale-[0.98] flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <span>Verifying MAMCET Domain...</span>
                  ) : (
                    <>
                      <span>SIGN IN WITH EMAIL</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            ) : !regVerificationStep ? (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. S. Karthik"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Official MAMCET Email
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="student@mamcet.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Reporter Account Type
                  </label>
                  <select
                    value={regRole === 'FACULTY' ? 'FACULTY' : 'STUDENT'}
                    onChange={(e) =>
                      setRegRole(e.target.value === 'FACULTY' ? 'FACULTY' : 'STUDENT')
                    }
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  >
                    <option value="STUDENT">Student (Reporter Portal)</option>
                    <option value="FACULTY">Faculty (Reporter Portal)</option>
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">
                    All self-registered accounts provision Reporter Portal access on /dashboard.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Create Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Minimum 6 characters"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full text-xs pl-9 pr-11 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs py-2.5 rounded-lg shadow-sm hover:shadow-md transition-all duration-150 active:scale-[0.98] flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60"
                >
                  <span>{loading ? 'Provisioning Account...' : 'REGISTER INSTITUTIONAL ACCOUNT'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyAndComplete} className="space-y-4">
                <div className="text-center p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <Mail className="w-8 h-8 text-[#0B1B3D] mx-auto mb-2" />
                  <div className="text-xs font-bold text-slate-800">
                    Verify Email Address
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 font-mono break-all">
                    {regEmail}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter code"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    className="w-full text-center text-sm font-mono tracking-widest px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#A6192E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-3 rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>VERIFY EMAIL &amp; COMPLETE SIGNUP</span>
                </button>
              </form>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 text-center">
              <span className="text-[11px] text-slate-400">
                Official CampusFix Service • M.A.M. College of Engineering &amp; Technology
              </span>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
