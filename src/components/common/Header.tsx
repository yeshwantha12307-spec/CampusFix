// ==============================================================================
// CAMPUSFIX AI — INSTITUTIONAL HEADER COMPONENT
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Shield,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { INSTITUTION, INITIAL_DEMO_USERS } from '@/lib/constants';
import { getStoredUser, setStoredUser } from '@/lib/auth';
import { User as UserType } from '@/types';

export const Header: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  useEffect(() => {
    // Initial fetch from stored session, fallback to student demo
    const stored = getStoredUser();
    if (stored) {
      setCurrentUser(stored);
    } else {
      // Default to student demo account for seamless demonstration
      const defaultUser = INITIAL_DEMO_USERS[0];
      setStoredUser(defaultUser);
      setCurrentUser(defaultUser);
    }

    const handleStorageChange = () => {
      setCurrentUser(getStoredUser());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleSwitchUser = (user: UserType | null) => {
    setStoredUser(user);
    setCurrentUser(user);
    setRoleMenuOpen(false);
    if (!user) {
      router.push('/login');
    } else if (user.role === 'IT_ADMIN' || user.role === 'SUPER_ADMIN') {
      router.push('/dashboard/admin');
    } else if (user.role === 'RESPONSIBLE_STAFF' || user.role === 'TECHNICIAN') {
      router.push('/dashboard/staff');
    } else {
      router.push('/dashboard');
    }
  };

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'IT Department', href: '/#it-department' },
    { label: 'Facilities', href: '/#facilities' },
    { label: 'How It Works', href: '/#how-it-works' },
    { label: 'Track Report', href: '/track' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      {/* Top Institutional Identity Banner */}
      <div className="bg-[#0B1B3D] text-white py-1.5 px-4 sm:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between text-xs gap-2">
          <div className="flex items-center space-x-2">
            <span className="font-semibold tracking-wider text-slate-200 uppercase">
              Affiliated to Anna University, Chennai • Approved by AICTE
            </span>
          </div>
          <div className="flex items-center space-x-4 text-slate-300">
            <span className="hidden sm:inline italic text-slate-400">
              “{INSTITUTION.tagline}”
            </span>
            <span className="bg-[#A6192E] text-white px-2 py-0.5 rounded font-mono font-medium text-[11px]">
              IT Dept Pilot
            </span>
          </div>
        </div>
      </div>

      {/* Main Header Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex items-center justify-between">
        {/* Institutional Brand Lockup (85% MAMCET Dominant) */}
        <Link href="/" className="flex items-center space-x-3.5 group">
          <div className="relative w-12 h-14 shrink-0 transition-transform group-hover:scale-102">
            <Image
              src={INSTITUTION.logoUrl}
              alt="M.A.M. College of Engineering & Technology Official Crest Logo"
              fill
              className="object-contain"
              priority
            />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] sm:text-base font-black tracking-tight text-[#0B1B3D] uppercase leading-tight font-serif">
              M.A.M. College of Engineering & Technology
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#A6192E] tracking-normal uppercase">
              Department of Information Technology
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
              <span className="text-[11px] font-medium text-slate-500">
                Official Campus Problem Resolution Portal
              </span>
              <span className="text-[11px] text-slate-400 font-medium">|</span>
              <span className="text-[10px] font-semibold text-[#0B1B3D]/70 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                Powered by CampusFix AI
              </span>
            </div>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center space-x-6 text-sm font-medium text-slate-700">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`transition-colors hover:text-[#0B1B3D] py-1 ${
                pathname === link.href
                  ? 'text-[#0B1B3D] font-bold border-b-2 border-[#A6192E]'
                  : ''
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Actions & Role Switcher */}
        <div className="hidden sm:flex items-center space-x-3">
          {/* Quick Primary CTA: Report a Problem */}
          <Link
            href="/report"
            className="inline-flex items-center justify-center bg-[#A6192E] hover:bg-[#831222] text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-md shadow-xs transition-all duration-150 hover:shadow-md"
          >
            <PlusCircle className="w-4 h-4 mr-1.5" />
            Report a Problem
          </Link>

          {/* User / Persona Switcher for effortless Principal/HOD live testing */}
          <div className="relative">
            <button
              onClick={() => setRoleMenuOpen(!roleMenuOpen)}
              className="inline-flex items-center space-x-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 rounded-md border border-slate-300 transition-colors"
              title="Switch user role for testing"
            >
              <User className="w-3.5 h-3.5 text-slate-600" />
              <div className="text-left leading-tight max-w-[130px] truncate">
                <span className="block font-bold text-[#0B1B3D] truncate">
                  {currentUser ? currentUser.fullName.split(' ')[0] : 'Sign In'}
                </span>
                <span className="block text-[10px] text-slate-500 font-semibold uppercase">
                  {currentUser ? currentUser.role.replace('_', ' ') : '@mamcet.com'}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {/* Persona Dropdown Menu */}
            {roleMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-xl border border-slate-200 py-2 z-50 text-xs animate-fade-in">
                <div className="px-3 py-2 border-b border-slate-100 bg-slate-50">
                  <div className="font-bold text-[#0B1B3D]">Active Session:</div>
                  <div className="text-slate-600 font-mono text-[11px]">
                    {currentUser?.email || 'Not logged in'}
                  </div>
                  <div className="mt-1">
                    <span className="inline-block bg-[#0B1B3D] text-white text-[10px] px-1.5 py-0.5 rounded font-semibold">
                      Role: {currentUser?.role || 'Guest'}
                    </span>
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    href={
                      currentUser?.role === 'IT_ADMIN' || currentUser?.role === 'SUPER_ADMIN'
                        ? '/dashboard/admin'
                        : currentUser?.role === 'RESPONSIBLE_STAFF' || currentUser?.role === 'TECHNICIAN'
                        ? '/dashboard/staff'
                        : '/dashboard'
                    }
                    onClick={() => setRoleMenuOpen(false)}
                    className="flex items-center px-3 py-2 hover:bg-slate-100 text-slate-800 font-medium"
                  >
                    <LayoutDashboard className="w-4 h-4 mr-2 text-[#0B1B3D]" />
                    Go to Portal Dashboard
                  </Link>

                  <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Switch Test Persona (@mamcet.com)
                  </div>

                  {INITIAL_DEMO_USERS.map((demo) => (
                    <button
                      key={demo.id}
                      onClick={() => handleSwitchUser(demo)}
                      className={`w-full text-left px-3 py-1.5 flex items-center justify-between hover:bg-slate-100 transition-colors ${
                        currentUser?.id === demo.id ? 'bg-amber-50 font-bold text-[#A6192E]' : 'text-slate-700'
                      }`}
                    >
                      <div className="truncate">
                        <div className="truncate font-semibold">{demo.fullName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{demo.email}</div>
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold shrink-0 ml-1">
                        {demo.role.replace('_', ' ')}
                      </span>
                    </button>
                  ))}

                  <div className="border-t border-slate-100 mt-1 pt-1">
                    <button
                      onClick={() => handleSwitchUser(null)}
                      className="w-full text-left px-3 py-1.5 text-rose-700 hover:bg-rose-50 flex items-center"
                    >
                      <LogOut className="w-3.5 h-3.5 mr-2" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile menu toggle */}
        <div className="lg:hidden flex items-center space-x-2">
          <Link
            href="/report"
            className="inline-flex items-center bg-[#A6192E] text-white text-xs font-semibold px-3 py-1.5 rounded"
          >
            Report
          </Link>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-md text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-3">
          <div className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-slate-100 hover:text-[#0B1B3D]"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#0B1B3D] font-bold"
            >
              My Reports & Dashboard
            </Link>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs text-slate-500 font-semibold mb-1">
              Active Persona: {currentUser?.fullName} ({currentUser?.role})
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => {
                  handleSwitchUser(INITIAL_DEMO_USERS[0]);
                  setMobileMenuOpen(false);
                }}
                className="p-1.5 border rounded bg-slate-50 text-left text-slate-700"
              >
                Student Demo
              </button>
              <button
                onClick={() => {
                  handleSwitchUser(INITIAL_DEMO_USERS[2]);
                  setMobileMenuOpen(false);
                }}
                className="p-1.5 border rounded bg-slate-50 text-left text-slate-700"
              >
                IT Admin Demo
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
