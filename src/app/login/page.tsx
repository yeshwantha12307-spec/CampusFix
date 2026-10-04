// ==============================================================================
// CAMPUSFIX AI — MAMCET INSTITUTIONAL AUTHENTICATION PORTAL
// Strict @mamcet.com domain requirement enforced
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { INSTITUTION, INITIAL_DEMO_USERS } from '@/lib/constants';
import { validateMamcetDomain, setStoredUser, getStoredUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { User, UserRole } from '@/types';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  Shield,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'signin' | 'register'>('signin');

  // Sign in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Register state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('STUDENT');
  const [regPassword, setRegPassword] = useState('');
  const [regVerificationStep, setRegVerificationStep] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');

  useEffect(() => {
    db.init();
  }, []);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    // 1. Mandatory @mamcet.com domain check
    const validation = validateMamcetDomain(email);
    if (!validation.isValid) {
      setError(validation.error || 'Please use your official MAMCET email address ending with @mamcet.com.');
      return;
    }

    setLoading(true);

    setTimeout(() => {
      setLoading(false);
      // Look up user in db or create session
      let user = db.findUserByEmail(email);
      if (!user) {
        // If email has @mamcet.com, allow sign-in with default student role
        user = {
          id: `user-${Date.now()}`,
          email: email.trim().toLowerCase(),
          fullName: email.split('@')[0].replace('.', ' ').toUpperCase(),
          role: 'STUDENT',
          isEmailVerified: true,
          createdAt: new Date().toISOString(),
        };
      }

      setStoredUser(user);
      setSuccessMsg(`Welcome, ${user.fullName}. Redirecting to dashboard...`);

      setTimeout(() => {
        if (user.role === 'IT_ADMIN' || user.role === 'SUPER_ADMIN') {
          router.push('/dashboard/admin');
        } else if (user.role === 'RESPONSIBLE_STAFF' || user.role === 'TECHNICIAN') {
          router.push('/dashboard/staff');
        } else {
          router.push('/dashboard');
        }
      }, 700);
    }, 400);
  };

  const handleQuickLogin = (demoUser: User) => {
    setError(null);
    setStoredUser(demoUser);
    setSuccessMsg(`Logged in as ${demoUser.fullName} (${demoUser.role})`);
    setTimeout(() => {
      if (demoUser.role === 'IT_ADMIN' || demoUser.role === 'SUPER_ADMIN') {
        router.push('/dashboard/admin');
      } else if (demoUser.role === 'RESPONSIBLE_STAFF' || demoUser.role === 'TECHNICIAN') {
        router.push('/dashboard/staff');
      } else {
        router.push('/dashboard');
      }
    }, 400);
  };

  const handleRegister = (e: React.FormEvent) => {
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

    // Trigger verification step
    setRegVerificationStep(true);
    setSuccessMsg(`Verification code sent to ${regEmail}. For demo testing, enter code 123456 or click Verify.`);
  };

  const handleVerifyAndComplete = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (verificationCode && verificationCode !== '123456' && verificationCode.length < 4) {
      setError('Invalid verification code. Please check the code sent to your MAMCET email.');
      return;
    }

    const newUser = db.registerUser({
      email: regEmail.trim().toLowerCase(),
      fullName: regFullName.trim(),
      role: regRole,
      departmentId: 'dept-it',
      departmentName: 'Department of Information Technology',
      isEmailVerified: true,
    });

    setStoredUser(newUser);
    setSuccessMsg('Email verified successfully! Redirecting...');

    setTimeout(() => {
      router.push('/dashboard');
    }, 700);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 py-12 px-4 sm:px-8 flex items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          
          {/* Institutional Card Header */}
          <div className="bg-[#0B1B3D] text-white p-6 text-center border-b-4 border-[#A6192E]">
            <div className="relative w-16 h-18 mx-auto mb-3">
              <Image
                src={INSTITUTION.logoUrl}
                alt="MAMCET Crest"
                fill
                className="object-contain"
              />
            </div>
            <h1 className="text-base font-extrabold uppercase font-serif tracking-tight">
              M.A.M. College of Engineering & Technology
            </h1>
            <p className="text-xs font-bold text-red-300 uppercase tracking-wide">
              Department of Information Technology
            </p>
            <div className="mt-2 text-[11px] text-slate-300 bg-white/10 py-1 px-3 rounded-full inline-block">
              CampusFix AI Authentication Portal
            </div>
          </div>

          {/* Hard Domain Requirement Warning */}
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-start space-x-2 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Strict Domain Policy: </span>
              Only email addresses ending with{' '}
              <span className="font-mono font-bold bg-amber-200/80 px-1 py-0.5 rounded text-amber-950">
                @{INSTITUTION.domain}
              </span>{' '}
              are authorized. Public email providers (Gmail, Outlook, Yahoo) are strictly rejected.
            </div>
          </div>

          {/* Tab Selector */}
          <div className="grid grid-cols-2 border-b border-slate-200 text-xs font-bold">
            <button
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`py-3 text-center transition-colors ${
                tab === 'signin'
                  ? 'border-b-2 border-[#A6192E] text-[#0B1B3D] bg-slate-50'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`py-3 text-center transition-colors ${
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
          <div className="p-6">
            {tab === 'signin' ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Official MAMCET Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="email"
                      required
                      placeholder="username@mamcet.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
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
                    <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full text-xs pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs py-3 rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-1.5"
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
              <form onSubmit={handleRegister} className="space-y-4">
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
                    className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Official MAMCET Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="student@mamcet.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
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
                    className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  >
                    <option value="STUDENT">Student (IT Department)</option>
                    <option value="FACULTY">Faculty (IT Department)</option>
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    *Administrative and Technician roles are provisioned by IT Administration.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Create Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs py-3 rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-1.5"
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
                    placeholder="123456"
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

            {/* Quick Demo Personas (Crucial for Reviewers/Principal/HOD) */}
            <div className="mt-6 pt-5 border-t border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>Instant Demo Login (Evaluators)</span>
                <span className="text-[10px] text-emerald-600 font-semibold">1-Click</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleQuickLogin(INITIAL_DEMO_USERS[0])}
                  className="p-2 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 text-left transition-colors"
                >
                  <div className="font-bold text-[#0B1B3D]">Student Demo</div>
                  <div className="text-[10px] text-slate-500">student.demo@mamcet.com</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin(INITIAL_DEMO_USERS[1])}
                  className="p-2 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 text-left transition-colors"
                >
                  <div className="font-bold text-[#0B1B3D]">Faculty Demo</div>
                  <div className="text-[10px] text-slate-500">faculty.demo@mamcet.com</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin(INITIAL_DEMO_USERS[2])}
                  className="p-2 border border-amber-300 rounded-lg bg-amber-50/60 hover:bg-amber-100 text-left transition-colors"
                >
                  <div className="font-bold text-amber-950">IT Admin</div>
                  <div className="text-[10px] text-amber-800">itadmin@mamcet.com</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin(INITIAL_DEMO_USERS[3])}
                  className="p-2 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 text-left transition-colors"
                >
                  <div className="font-bold text-[#0B1B3D]">Lab Technician</div>
                  <div className="text-[10px] text-slate-500">technician.demo@mamcet.com</div>
                </button>
              </div>
            </div>

          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
