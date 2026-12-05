// ==============================================================================
// CAMPUSFIX AI — COMPACT INSTITUTIONAL HEADER & 2-PORTAL NAVIGATION DRAWER
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ChevronDown,
  Cpu,
  GitBranch,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { INSTITUTION } from '@/lib/constants';
import {
  getStoredUser,
  setStoredUser,
  getRoleDashboardPath,
  isAdminRole,
  normalizeRole,
} from '@/lib/auth';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { User as UserType } from '@/types';

export const Header: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [activeHash, setActiveHash] = useState<string>('');
  const [scrollProgress, setScrollProgress] = useState<number>(0);

  const syncUserFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          const normalizedUser: UserType = {
            ...data.user,
            role: normalizeRole(data.user.role),
          };
          setCurrentUser(normalizedUser);
          setStoredUser(normalizedUser);
          return;
        }
      }
      if (res.status === 401 || res.status === 403) {
        setCurrentUser(null);
        setStoredUser(null);
      }
    } catch {
      const cached = getStoredUser();
      setCurrentUser(cached);
    }
  }, []);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached) {
      setCurrentUser(cached);
    }
    syncUserFromServer();

    if (typeof window !== 'undefined') {
      setActiveHash(window.location.hash || '');
    }

    const handleStorageChange = () => {
      setCurrentUser(getStoredUser());
    };
    const handleHashChange = () => {
      setActiveHash(window.location.hash || '');
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncUserFromServer();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('hashchange', handleHashChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('hashchange', handleHashChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [pathname, syncUserFromServer]);

  useEffect(() => {
    if (!drawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (pathname !== '/' || typeof window === 'undefined') return;

    const sectionIds = ['it-department', 'facilities', 'how-it-works'];
    const handleScrollTop = () => {
      if (window.scrollY < 140) {
        setActiveHash('');
      }
    };
    window.addEventListener('scroll', handleScrollTop, { passive: true });

    if (typeof IntersectionObserver === 'undefined') {
      return () => window.removeEventListener('scroll', handleScrollTop);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveHash(`#${visible[0].target.id}`);
        }
      },
      {
        rootMargin: '-20% 0px -55% 0px',
        threshold: 0.05,
      }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      window.removeEventListener('scroll', handleScrollTop);
      observer.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    setDrawerOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop || 0;
      const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Continue clearing client state
    }
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase?.auth.signOut();
    } catch {
      // Ignore client sign-out error
    }
    setStoredUser(null);
    setCurrentUser(null);
    setUserMenuOpen(false);
    setDrawerOpen(false);
    router.push('/login');
  };

  const primaryLinks = [
    { label: 'Home', href: '/', hash: '', icon: Home },
    { label: 'IT Department', href: '/#it-department', hash: '#it-department', icon: Building2 },
    { label: 'Facilities', href: '/#facilities', hash: '#facilities', icon: Cpu },
    { label: 'How It Works', href: '/#how-it-works', hash: '#how-it-works', icon: GitBranch },
    { label: 'Track Report', href: '/track', hash: '', icon: Search },
  ];

  const isPrimaryActive = useCallback(
    (href: string, hash: string) => {
      if (href === '/') {
        return pathname === '/' && !activeHash;
      }
      if (hash) {
        return pathname === '/' && activeHash === hash;
      }
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [pathname, activeHash]
  );

  const isAdmin = Boolean(currentUser && isAdminRole(currentUser.role));

  return (
    <>
      <header className="sticky top-0 z-40 h-14 lg:h-16 backdrop-blur-md bg-white/85 border-b border-slate-200/70 shadow-2xs">
        <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto h-full px-3.5 sm:px-6 lg:px-8 2xl:px-12 flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                setDrawerOpen((prev) => !prev);
              }}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="inline-flex items-center justify-center p-2 min-h-[40px] min-w-[40px] rounded-lg text-[#0B1B3D] hover:bg-[#0B1B3D]/5 active:bg-[#0B1B3D]/10 transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href="/"
              onClick={() => {
                setActiveHash('');
                setDrawerOpen(false);
              }}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 group"
            >
              <div className="relative w-7 h-8 lg:w-8 lg:h-9 shrink-0 transition-transform duration-200 group-hover:scale-105">
                <Image
                  src={INSTITUTION.logoUrl}
                  alt="MAMCET Crest"
                  fill
                  sizes="(min-width: 1024px) 32px, 28px"
                  className="object-contain"
                  priority
                />
              </div>
              <div className="min-w-0">
                <span className="text-sm sm:text-[15px] lg:text-base font-black tracking-tight text-[#0B1B3D] font-serif whitespace-nowrap block leading-tight">
                  MAMCET
                  <span className="hidden sm:inline">
                    <span className="text-[#A6192E] mx-1">•</span>CampusFix
                  </span>
                </span>
                <span className="hidden lg:block text-[10px] font-medium text-slate-500 leading-none whitespace-nowrap mt-0.5">
                  IT Department Portal
                </span>
              </div>
            </Link>
          </div>

          {/* Role-Dynamic Action Controls */}
          <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 shrink-0">
            {isAdmin ? (
              <Link
                href="/admin"
                className="inline-flex items-center justify-center gap-1.5 bg-[#0B1B3D] hover:bg-[#162B57] text-white text-xs lg:text-sm font-semibold px-3 sm:px-3.5 lg:px-4 py-2 min-h-[40px] rounded-lg shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <Shield className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0 text-red-300" />
                <span>Admin Portal</span>
              </Link>
            ) : (
              <Link
                href="/report"
                className="inline-flex items-center justify-center gap-1.5 bg-[#A6192E] hover:bg-[#831222] text-white text-xs lg:text-sm font-semibold px-3 sm:px-3.5 lg:px-4 py-2 min-h-[40px] rounded-lg shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" />
                <span className="lg:hidden">Report</span>
                <span className="hidden lg:inline">Report a Problem</span>
              </Link>
            )}

            {currentUser ? (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setUserMenuOpen((prev) => !prev);
                  }}
                  aria-label="Account Menu"
                  aria-expanded={userMenuOpen}
                  className="inline-flex items-center gap-1.5 text-xs lg:text-sm font-medium bg-white/90 hover:bg-slate-100 text-slate-800 px-2.5 sm:px-3 lg:px-3.5 py-1.5 min-h-[40px] rounded-lg border border-slate-300/90 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="w-6 h-6 rounded-full bg-[#0B1B3D] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {currentUser.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline font-bold text-[#0B1B3D] max-w-[110px] lg:max-w-[160px] truncate">
                    {currentUser.fullName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-md rounded-xl shadow-xl border border-slate-200 py-2 z-50 text-xs animate-fade-in">
                    <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/80">
                      <div className="font-bold text-[#0B1B3D] truncate">{currentUser.fullName}</div>
                      <div className="text-slate-600 font-mono text-[11px] truncate mt-0.5">
                        {currentUser.email}
                      </div>
                      <div className="mt-1.5">
                        <span className="inline-block bg-[#0B1B3D] text-white text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase">
                          {normalizeRole(currentUser.role)}
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link
                        href={getRoleDashboardPath(currentUser.role)}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center px-3.5 py-2 hover:bg-slate-100 text-slate-800 font-medium transition-colors"
                      >
                        {isAdmin ? (
                          <Shield className="w-4 h-4 mr-2 text-[#A6192E] shrink-0" />
                        ) : (
                          <LayoutDashboard className="w-4 h-4 mr-2 text-[#0B1B3D] shrink-0" />
                        )}
                        <span>{isAdmin ? 'Admin Portal' : 'My Dashboard'}</span>
                      </Link>

                      {!isAdmin && (
                        <Link
                          href="/report"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center px-3.5 py-2 hover:bg-slate-100 text-slate-800 font-medium transition-colors"
                        >
                          <PlusCircle className="w-4 h-4 mr-2 text-[#A6192E] shrink-0" />
                          <span>Report a Problem</span>
                        </Link>
                      )}

                      <div className="border-t border-slate-100 mt-1 pt-1">
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="w-full text-left px-3.5 py-2 text-rose-700 hover:bg-rose-50 flex items-center font-medium transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5 mr-2 shrink-0" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 text-xs lg:text-sm font-semibold bg-white/90 hover:bg-slate-50 text-[#0B1B3D] px-3 sm:px-3.5 lg:px-4 py-2 min-h-[40px] rounded-lg border border-slate-300/90 shadow-2xs hover:shadow-xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0B1B3D] shrink-0" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="absolute bottom-0 inset-x-0 h-[2px] bg-transparent pointer-events-none"
        >
          <div
            className="h-full bg-[#A6192E] transition-[width] duration-75 ease-out"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      </header>

      <div
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-50 backdrop-blur-sm bg-slate-950/40 transition-opacity duration-300 ease-out ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        aria-label="Primary Sidebar Navigation"
        aria-hidden={!drawerOpen}
        className={`fixed inset-y-0 left-0 z-50 w-[82vw] max-w-72 sm:w-80 sm:max-w-none 2xl:w-96 bg-[#0B1B3D]/95 backdrop-blur-xl text-slate-200 border-r border-white/10 shadow-2xl flex flex-col overflow-x-hidden transition-transform duration-300 ease-out ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <Link
            href="/"
            onClick={() => {
              setActiveHash('');
              setDrawerOpen(false);
            }}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="relative w-8 h-9 shrink-0 bg-white/10 p-1 rounded-lg border border-white/15">
              <Image
                src={INSTITUTION.logoUrl}
                alt="MAMCET Crest"
                fill
                sizes="32px"
                className="object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-white uppercase tracking-tight font-serif truncate">
                MAMCET
              </div>
              <div className="text-[11px] font-bold text-red-300 truncate">
                IT Dept • CampusFix
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-5">
          <div>
            <div className="px-3 mb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
              Navigation
            </div>
            <div className="space-y-1">
              {primaryLinks.map((link) => {
                const Icon = link.icon;
                const active = isPrimaryActive(link.href, link.hash);
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => {
                      setActiveHash(link.hash);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                      active
                        ? 'bg-[#A6192E] text-white shadow-sm'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-300'}`} />
                    <span className="truncate whitespace-nowrap">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Clean 2-Portal Role Navigation */}
          <div>
            <div className="px-3 mb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {isAdmin ? 'Admin Portal' : 'Reporter Portal'}
            </div>
            <div className="space-y-1">
              {currentUser && isAdmin ? (
                <Link
                  href="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                    pathname.startsWith('/admin')
                      ? 'bg-[#A6192E] text-white shadow-sm'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Shield className="w-4 h-4 shrink-0 text-slate-300" />
                  <span className="truncate whitespace-nowrap">Admin Portal</span>
                </Link>
              ) : (
                <>
                  {currentUser && (
                    <Link
                      href="/dashboard"
                      onClick={() => setDrawerOpen(false)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                        pathname === '/dashboard'
                          ? 'bg-[#A6192E] text-white shadow-sm'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <LayoutDashboard className="w-4 h-4 shrink-0 text-slate-300" />
                      <span className="truncate whitespace-nowrap">My Dashboard</span>
                    </Link>
                  )}

                  <Link
                    href="/report"
                    onClick={() => setDrawerOpen(false)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                      pathname.startsWith('/report')
                        ? 'bg-[#A6192E] text-white shadow-sm'
                        : 'bg-white/5 text-red-200 hover:bg-[#A6192E]/85 hover:text-white border border-white/10'
                    }`}
                  >
                    <PlusCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate whitespace-nowrap">Report a Problem</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>

        <div className="p-3.5 border-t border-white/10 bg-[#071228]/80 shrink-0 space-y-2.5">
          {currentUser ? (
            <>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#A6192E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">{currentUser.fullName}</div>
                  <div className="text-[10px] text-slate-300 font-mono truncate">{currentUser.email}</div>
                  <span className="inline-block mt-0.5 text-[9px] font-bold uppercase tracking-wider text-red-200">
                    {normalizeRole(currentUser.role)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-rose-200 bg-rose-950/50 hover:bg-rose-900/70 border border-rose-800/60 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-300 leading-snug">
                Sign in with your verified <span className="font-mono text-white">@{INSTITUTION.domain}</span> account to manage reports.
              </p>
              <Link
                href="/login"
                onClick={() => setDrawerOpen(false)}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs py-2.5 px-3 rounded-lg shadow-sm transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Sign In to Portal</span>
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
