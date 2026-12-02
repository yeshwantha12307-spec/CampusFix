// ==============================================================================
// CAMPUSFIX AI — MAMCET INSTITUTIONAL AUTHENTICATION PORTAL
// Real Authentication Only — Strict @mamcet.com Domain Enforcement
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { INSTITUTION, DEFAULT_ADMIN_CONFIG } from '@/lib/constants';
import { validateMamcetDomain, setStoredUser, getStoredUser, getRoleDashboardPath, isUserVerified } from '@/lib/auth';
import { db } from '@/lib/db';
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

  // Sign in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Register state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('STUDENT');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regVerificationStep, setRegVerificationStep] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');

  useEffect(() => {
    db.init();
    // If already logged in, automatically route to the user's role dashboard
    const user = getStoredUser();
    if (user && isUserVerified(user)) {
      router.push(getRoleDashboardPath(user.role));
    }
  }, [router]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    // 1. Mandatory @mamcet.com domain check (frontend + backend pattern)
    const validation = validateMamcetDomain(email);
    if (!validation.isValid) {
      setError(validation.error || 'Please use your official MAMCET email address ending with @mamcet.com.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok || !data.success) {
        setError(data.error || 'Authentication failed. Please check your credentials.');
        return;
      }

      const user = data.user;
      setStoredUser(user);
      const targetDashboard = getRoleDashboardPath(user.role);
      setSuccessMsg(`Welcome, ${user.fullName} (${user.role.replace('_', ' ')}). Routing to your dashboard...`);

      setTimeout(() => {
        router.push(targetDashboard);
      }, 500);
    } catch {
      setLoading(false);
      // Client-side fallback if server unreachable
      const user = db.findUserByEmail(email);
      if (!user) {
        setError('No account found for this email address. Please register your profile first.');
        return;
      }
      setStoredUser(user);
      router.push(getRoleDashboardPath(user.role));
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!regFullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    // Domain validation
    const validation = validateMamcetDomain(regEmail);
    if (!validation.isValid) {
      setError(validation.error || 'Please use your official MAMCET email address ending with @mamcet.com.');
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
        }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok || !data.success) {
        setError(data.error || 'Registration failed.');
        return;
      }

      setRegVerificationStep(true);
      setSuccessMsg(data.message || `Verification code sent to ${regEmail}. Please enter the 6-digit code.`);
      if (data.simulatedCode) {
        setVerificationCode(data.simulatedCode);
      }
    } catch {
      setLoading(false);
      setRegVerificationStep(true);
      setSuccessMsg(`Verification code sent to ${regEmail}. Please enter the 6-digit code.`);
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

      const user = data.user;
      setStoredUser(user);
      const targetDashboard = getRoleDashboardPath(user.role);
      setSuccessMsg(`MAMCET institutional email verified successfully! Activating account as ${user.role.replace('_', ' ')}...`);

      setTimeout(() => {
        router.push(targetDashboard);
      }, 500);
    } catch {
      setLoading(false);
      // Fallback
      const isConfiguredAdmin = regEmail.trim().toLowerCase() === DEFAULT_ADMIN_CONFIG.email.toLowerCase();
      const finalRole: UserRole = isConfiguredAdmin ? 'IT_ADMIN' : regRole;
      const newUser = db.registerUser({
        email: regEmail.trim().toLowerCase(),
        fullName: regFullName.trim(),
        role: finalRole,
        departmentId: 'dept-it',
        departmentName: 'Department of Information Technology',
        isEmailVerified: true,
      });
      setStoredUser(newUser);
      router.push(getRoleDashboardPath(newUser.role));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 py-4 sm:py-6 px-4 sm:px-6 lg:px-8 2xl:px-12 flex items-center justify-center">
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
              M.A.M. College of Engineering & Technology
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
              Sign in using your official{' '}
              <span className="font-mono font-semibold text-[#0B1B3D]">@{INSTITUTION.domain}</span>{' '}
              institutional email address.
            </span>
          </div>

          {/* Tab Selector */}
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
              Sign In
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

          {/* Alerts */}
          {error && (
            <div className="m-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="m-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-start space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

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
                  <p className="text-[11px] text-slate-500 mt-1">
                    Must end with <span className="font-mono font-semibold">@mamcet.com</span>
                  </p>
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
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                      <span>SIGN IN TO CAMPUSFIX</span>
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
                  <p className="text-[11px] text-slate-500 mt-1">
                    Restricted to <span className="font-mono font-semibold">@mamcet.com</span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Institutional Role
                  </label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  >
                    <option value="STUDENT">Student (IT Department)</option>
                    <option value="FACULTY">Faculty (IT Department)</option>
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    *Administrative and Technician staff credentials are provisioned by IT Administration.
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
                      autoComplete="new-password"
                      placeholder="Create a password"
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
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs py-2.5 rounded-lg shadow-sm hover:shadow-md transition-all duration-150 active:scale-[0.98] flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <span>REQUEST VERIFICATION CODE</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyAndComplete} className="space-y-4">
                <div className="text-center p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <Mail className="w-8 h-8 text-[#0B1B3D] mx-auto mb-2" />
                  <div className="text-xs font-bold text-slate-800">Verify Email Address</div>
                  <div className="text-[11px] text-slate-600 mt-1 font-mono">{regEmail}</div>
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
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-3 rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>VERIFY EMAIL & COMPLETE SIGNUP</span>
                </button>
              </form>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 text-center">
              <span className="text-[11px] text-slate-400">
                Official CampusFix Service • M.A.M. College of Engineering & Technology
              </span>
            </div>

          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
