import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  GraduationCap,
  Building2,
  Users,
  Wifi,
  Crown,
  Briefcase,
  Shield,
  Mail,
  Lock,
  User as UserIcon,
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { getDefaultDashboardForRole } from '../lib/permissions';
import { IT_STAFF_RECORDS } from '../data/mamcetItDepartment';

interface LoginPageProps {
  onNavigate: (view: string) => void;
}

type AuthTab = 'login' | 'register' | 'forgot';

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { switchStaffUser } = useApp();
  const {
    isSupabaseMode,
    session,
    profile,
    profileMissing,
    authError,
    sessionExpiredNotice,
    isPasswordRecovery,
    isLoading,
    signIn,
    signUpStudent,
    resendVerification,
    sendPasswordReset,
    completePasswordRecovery,
    signOut,
    refreshProfile,
    clearAuthMessages,
  } = useAuth();

  // Supabase Auth form state
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [academicYear, setAcademicYear] = useState('2nd Year');
  const [newRecoveryPassword, setNewRecoveryPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  // Local unconfigured dev-demo state
  const [selectedUserKey, setSelectedUserKey] = useState<string>('analraj');

  const handleTabSwitch = (tab: AuthTab) => {
    setActiveTab(tab);
    setFormError(null);
    setSuccessMessage(null);
    clearAuthMessages();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      const role = await signIn(email, password);
      onNavigate(getDefaultDashboardForRole(role));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setFormError(msg);
      if (msg.toLowerCase().includes('verify your email')) {
        setPendingVerificationEmail(email.trim().toLowerCase());
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpStudent({
        fullName,
        email,
        password,
        registerNumber,
        academicYear,
      });

      if (res.needsEmailVerification) {
        setPendingVerificationEmail(res.email);
        setSuccessMessage(
          `Registration successful! A verification email has been sent to ${res.email}. Please confirm your email before signing in.`
        );
        setPassword('');
        setConfirmPassword('');
        setActiveTab('login');
      } else {
        setSuccessMessage('Registration complete. Signing in...');
        onNavigate('dashboard');
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSuccessMessage(
        'If an account exists for that email, a password reset link has been sent.'
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await completePasswordRecovery(newRecoveryPassword);
      setSuccessMessage('Password updated successfully. You may now continue.');
      setNewRecoveryPassword('');
      if (profile) {
        onNavigate(getDefaultDashboardForRole(profile.role));
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerificationEmail) return;
    setFormError(null);
    setSubmitting(true);
    try {
      await resendVerification(pendingVerificationEmail);
      setSuccessMessage(`Verification email re-sent to ${pendingVerificationEmail}.`);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================================
  // PRODUCTION / SUPABASE AUTHENTICATED MODE (No DEMO_USERS bypass)
  // =========================================================================
  if (isSupabaseMode) {
    // Handle password recovery link redirect
    if (isPasswordRecovery) {
      return (
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-slate-50 via-blue-50/25 to-slate-50">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-black text-slate-900">Set New Password</h1>
              <p className="text-xs text-slate-500">
                Enter a strong new password (at least 8 characters) for your CampusFix AI account.
              </p>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleRecoverySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newRecoveryPassword}
                  onChange={(e) => setNewRecoveryPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Update Password</span>
              </button>
            </form>
          </div>
        </div>
      );
    }

    // Handle authenticated Auth user whose `public.users` row is missing or blocked
    if (session && profileMissing) {
      return (
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-slate-50 via-blue-50/25 to-slate-50">
          <div className="max-w-md w-full bg-white rounded-3xl border border-amber-200 shadow-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">Profile Provisioning Required</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {authError ||
                    'Your authentication session is active, but your institutional profile in public.users is incomplete or pending administrator approval.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void refreshProfile()}
                disabled={isLoading}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Retry Profile Load</span>
              </button>

              <button
                type="button"
                onClick={() => void signOut()}
                className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    const displayError = formError || authError;

    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-slate-50 via-blue-50/25 to-slate-50">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5"
        >
          {/* Header */}
          <div className="text-center space-y-2 border-b border-slate-100 pb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
              <Shield className="w-3.5 h-3.5" />
              <span>Authenticated Campus Portal</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              CAMPUS<span className="text-blue-600">FIX</span> AI
            </h1>
            <p className="text-xs text-slate-500">
              Sign in with your institutional credentials or register a Student account.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-2xl text-xs font-bold">
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Student Sign Up' },
              { id: 'forgot', label: 'Reset Password' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabSwitch(tab.id as AuthTab)}
                className={`py-2 rounded-xl transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Status Banners */}
          {sessionExpiredNotice && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{sessionExpiredNotice}</span>
            </div>
          )}

          {displayError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{displayError}</span>
              </div>
              {pendingVerificationEmail && (
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  disabled={submitting}
                  className="text-xs font-bold text-blue-700 underline cursor-pointer"
                >
                  Resend verification email to {pendingVerificationEmail}
                </button>
              )}
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* SIGN IN FORM */}
          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || isLoading}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-60"
              >
                {(submitting || isLoading) && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign In to CampusFix AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STUDENT REGISTRATION FORM */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 text-[11px] text-blue-900">
                New public signups are provisioned strictly with <strong>Student</strong> permissions. Staff and Admin accounts are created by College Administration.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Register No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={registerNumber}
                    onChange={(e) => setRegisterNumber(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Year</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="Final Year">Final Year</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Confirm</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Create Student Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* PASSWORD RESET FORM */}
          {activeTab === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <p className="text-xs text-slate-500">
                Enter your registered institutional email and we will send you a secure password recovery link.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Registered Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Send Recovery Email</span>
              </button>
            </form>
          )}
        </motion.div>
      </div>
    );
  }

  // =========================================================================
  // LOCAL UNCONFIGURED DEMO MODE (Only when Supabase env is not configured)
  // =========================================================================
  const staffPersonas = [
    {
      key: 'analraj',
      name: 'Analraj Sir',
      designation: IT_STAFF_RECORDS.analraj.designation,
      responsibility: 'Network issues in the IT Department',
      icon: Wifi,
    },
    {
      key: 'mathumitha',
      name: 'Mathumitha Mam',
      designation: IT_STAFF_RECORDS.mathumitha.designation,
      responsibility: 'IT Department HOD',
      icon: Crown,
    },
    {
      key: 'lillypet',
      name: 'Lillypet Mam',
      designation: IT_STAFF_RECORDS.lillypet.designation,
      responsibility: '2nd Year Class Coordinator',
      icon: GraduationCap,
    },
    {
      key: 'revathy',
      name: 'Revathy Mam',
      designation: IT_STAFF_RECORDS.revathy.designation,
      responsibility: '3rd Year Class Coordinator',
      icon: Users,
    },
    {
      key: 'priyanka',
      name: 'Priyanka Mam',
      designation: IT_STAFF_RECORDS.priyanka.designation,
      responsibility: 'Final Year Class Coordinator • Placement • Outside-college activities',
      icon: Briefcase,
    },
  ];

  const handle1ClickLogin = (userKey: string) => {
    switchStaffUser(userKey);
    if (userKey === 'admin') {
      onNavigate('admin-dashboard');
    } else if (userKey === 'student') {
      onNavigate('dashboard');
    } else {
      onNavigate('staff-dashboard');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-slate-50 via-blue-50/25 to-slate-50">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl w-full bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6"
      >
        <div className="text-center space-y-2 border-b border-slate-100 pb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <Building2 className="w-3.5 h-3.5" />
            <span>Local Demo Mode (Supabase Not Configured)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            CAMPUS<span className="text-blue-600">FIX</span> AI
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-semibold max-w-lg mx-auto">
            Information Technology (IT) Department
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700">
              1-Click Login — Local Demo Staff Personas:
            </span>
            <span className="text-[11px] text-amber-700 font-bold">Dev Only</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {staffPersonas.map((staff) => {
              const isSelected = selectedUserKey === staff.key;
              const IconComp = staff.icon;
              return (
                <div
                  key={staff.key}
                  onClick={() => {
                    setSelectedUserKey(staff.key);
                    handle1ClickLogin(staff.key);
                  }}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 shadow-md ring-2 ring-blue-600/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-slate-900 truncate">{staff.name}</h4>
                        <span className="text-[9px] font-bold text-blue-700 block truncate">
                          {staff.designation}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-snug line-clamp-3">
                      {staff.responsibility}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handle1ClickLogin(staff.key);
                    }}
                    className="w-full py-1.5 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                  >
                    <span>Login</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 block">
              Student Portal Access:
            </span>
            <div
              onClick={() => handle1ClickLogin('student')}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-blue-300 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 group-hover:text-blue-600">Student Portal</h4>
                  <p className="text-[11px] text-slate-500">Report &amp; Track IT Department Issues</p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs group-hover:bg-blue-700 transition-colors">
                Enter Student Portal →
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 block">
              Department Administration:
            </span>
            <div
              onClick={() => handle1ClickLogin('admin')}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                  <Shield className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 group-hover:text-blue-600">Mathumitha Mam</h4>
                  <p className="text-[11px] text-slate-500">IT Department HOD</p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs group-hover:bg-blue-600 transition-colors">
                HOD Portal →
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
