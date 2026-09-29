import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Lock,
  Mail,
  ArrowRight,
  GraduationCap,
  Wrench,
  Shield,
  BookOpen,
  Briefcase,
  Crown,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';

interface LoginPageProps {
  onNavigate: (view: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { loginAs } = useApp();

  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [email, setEmail] = useState('student@campusfix.ai');
  const [password, setPassword] = useState('student123');
  const [error, setError] = useState('');

  const roleCredentials: Record<
    UserRole,
    { email: string; pass: string; label: string; desc: string; icon: React.ElementType }
  > = {
    student: {
      email: 'student@campusfix.ai',
      pass: 'student123',
      label: 'Student',
      desc: 'Report problems, upload photo evidence, monitor progress & verify fixes',
      icon: GraduationCap,
    },
    faculty: {
      email: 'faculty@campusfix.ai',
      pass: 'faculty123',
      label: 'Faculty',
      desc: 'Report classroom/lab issues, track own tickets & view department items',
      icon: BookOpen,
    },
    staff: {
      email: 'staff@campusfix.ai',
      pass: 'staff123',
      label: 'Maintenance Staff',
      desc: 'Mobile-first work orders, before/after evidence photos & completion log',
      icon: Wrench,
    },
    coordinator: {
      email: 'coordinator@campusfix.ai',
      pass: 'coord123',
      label: 'Dept Coordinator',
      desc: 'Department triage, assign technicians, adjust priority & SLA monitoring',
      icon: Briefcase,
    },
    admin: {
      email: 'admin@campusfix.ai',
      pass: 'admin123',
      label: 'Campus Admin',
      desc: 'Campus-wide oversight, incident declaration, SLA audits & reports',
      icon: Shield,
    },
    superadmin: {
      email: 'superadmin@campusfix.ai',
      pass: 'super123',
      label: 'Super Admin',
      desc: 'Full institution control, audit logs, system configs & department rules',
      icon: Crown,
    },
  };

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(roleCredentials[role].email);
    setPassword(roleCredentials[role].pass);
    setError('');
  };

  const navigateForRole = (role: UserRole) => {
    if (role === 'admin' || role === 'superadmin') {
      onNavigate('admin-dashboard');
    } else if (role === 'staff' || role === 'coordinator') {
      onNavigate('staff-dashboard');
    } else {
      onNavigate('dashboard');
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    let targetRole = selectedRole;
    if (email === 'admin@campusfix.ai') targetRole = 'admin';
    else if (email === 'superadmin@campusfix.ai') targetRole = 'superadmin';
    else if (email === 'coordinator@campusfix.ai') targetRole = 'coordinator';
    else if (email === 'faculty@campusfix.ai') targetRole = 'faculty';
    else if (email === 'staff@campusfix.ai') targetRole = 'staff';
    else if (email === 'student@campusfix.ai') targetRole = 'student';

    loginAs(targetRole);
    navigateForRole(targetRole);
  };

  const handleInstantLogin = (role: UserRole) => {
    loginAs(role);
    navigateForRole(role);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-slate-50">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8"
      >
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-blue-500/20">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Sign In to CampusFix AI
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Intelligent Campus Problem Management Portal
          </p>
        </div>

        {/* Role Selection Tabs */}
        <div className="bg-slate-100 p-1.5 rounded-2xl grid grid-cols-3 sm:grid-cols-6 gap-1 mb-6">
          {(['student', 'faculty', 'staff', 'coordinator', 'admin', 'superadmin'] as UserRole[]).map((r) => {
            const Item = roleCredentials[r];
            const Icon = Item.icon;
            const isSelected = selectedRole === r;

            return (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleSelect(r)}
                className={`py-2 px-1 text-center rounded-xl text-[11px] font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white text-blue-700 shadow-xs border border-slate-200 ring-2 ring-blue-500/20'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full">{Item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-xs text-slate-800 outline-none transition-all"
                placeholder="you@campusfix.ai"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <span className="text-[11px] text-blue-600 hover:underline cursor-pointer">
                Demo Auth Active
              </span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-xs text-slate-800 outline-none transition-all"
                placeholder="••••••••"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
          >
            <span>Sign In as {roleCredentials[selectedRole].label}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Demo Fast Login Pills */}
        <div className="mt-8 pt-6 border-t border-slate-100">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5 text-center">
            One-Click Demo Credentials
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={() => handleInstantLogin('student')}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors flex items-center justify-between text-xs cursor-pointer"
            >
              <div>
                <span className="font-bold text-slate-800 block">Student Demo</span>
                <span className="text-[10px] text-slate-500">student@campusfix.ai</span>
              </div>
              <span className="text-[11px] text-blue-600 font-semibold">Enter →</span>
            </button>

            <button
              onClick={() => handleInstantLogin('faculty')}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors flex items-center justify-between text-xs cursor-pointer"
            >
              <div>
                <span className="font-bold text-slate-800 block">Faculty Demo</span>
                <span className="text-[10px] text-slate-500">faculty@campusfix.ai</span>
              </div>
              <span className="text-[11px] text-blue-600 font-semibold">Enter →</span>
            </button>

            <button
              onClick={() => handleInstantLogin('staff')}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors flex items-center justify-between text-xs cursor-pointer"
            >
              <div>
                <span className="font-bold text-slate-800 block">Maintenance Staff</span>
                <span className="text-[10px] text-slate-500">staff@campusfix.ai</span>
              </div>
              <span className="text-[11px] text-blue-600 font-semibold">Enter →</span>
            </button>

            <button
              onClick={() => handleInstantLogin('coordinator')}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors flex items-center justify-between text-xs cursor-pointer"
            >
              <div>
                <span className="font-bold text-slate-800 block">Dept Coordinator</span>
                <span className="text-[10px] text-slate-500">coordinator@campusfix.ai</span>
              </div>
              <span className="text-[11px] text-blue-600 font-semibold">Enter →</span>
            </button>

            <button
              onClick={() => handleInstantLogin('admin')}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors flex items-center justify-between text-xs cursor-pointer"
            >
              <div>
                <span className="font-bold text-slate-800 block">Campus Admin</span>
                <span className="text-[10px] text-slate-500">admin@campusfix.ai</span>
              </div>
              <span className="text-[11px] text-blue-600 font-semibold">Enter →</span>
            </button>

            <button
              onClick={() => handleInstantLogin('superadmin')}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors flex items-center justify-between text-xs cursor-pointer"
            >
              <div>
                <span className="font-bold text-slate-800 block">Super Admin</span>
                <span className="text-[10px] text-slate-500">superadmin@campusfix.ai</span>
              </div>
              <span className="text-[11px] text-blue-600 font-semibold">Enter →</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
