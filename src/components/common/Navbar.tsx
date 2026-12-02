import React, { useState } from 'react';
import {
  Bell,
  Sparkles,
  Shield,
  User as UserIcon,
  LogOut,
  RotateCcw,
  Menu,
  X,
  ChevronDown,
  Building,
  GraduationCap,
  Wrench,
  Volume2,
  VolumeX,
  Building2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string, complaintId?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, onNavigate }) => {
  const {
    currentUser,
    activeRole,
    switchRole,
    switchStaffUser,
    logout,
    resetDemoData,
    unreadNotificationCount,
    notifications,
    markNotificationAsRead,
    currentTenant,
    isAudioMuted,
    toggleAudioMute,
  } = useApp();

  const { isSupabaseMode, isAuthenticated, canonicalRole } = useAuth();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const roles: { id: UserRole; label: string; icon: React.ElementType }[] = [
    { id: 'student', label: 'Student', icon: GraduationCap },
    { id: 'staff', label: 'Staff', icon: Wrench },
    { id: 'coordinator', label: 'HOD / Coord', icon: Building },
    { id: 'admin', label: 'Admin', icon: Shield },
  ];

  const recentNotifications = notifications
    .filter((n) => n.targetRole === 'all' || n.targetRole === activeRole || !n.targetRole)
    .slice(0, 5);

  const handleRoleClick = (roleId: UserRole) => {
    switchRole(roleId);
    if (roleId === 'admin') {
      onNavigate('admin-dashboard');
    } else if (roleId === 'staff' || roleId === 'coordinator') {
      onNavigate('staff-dashboard');
    } else {
      onNavigate('dashboard');
    }
  };

  const handleStaffSelect = (staffKey: string) => {
    switchStaffUser(staffKey);
    setShowStaffModal(false);
    if (staffKey === 'admin') onNavigate('admin-dashboard');
    else if (staffKey.startsWith('student')) onNavigate('dashboard');
    else onNavigate('staff-dashboard');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      {/* Institutional Active College & Department Banner */}
      {currentView !== 'landing' && (
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white py-1.5 px-4 sm:px-6 lg:px-8 text-xs border-b border-blue-900/40 shadow-xs flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-600 text-white font-black text-[10px] tracking-wider shrink-0 whitespace-nowrap shadow-sm shadow-blue-600/30">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              MAMCET IT
            </span>
            <span className="font-extrabold text-white text-xs sm:text-sm tracking-tight truncate hidden sm:inline">
              M.A.M. College of Engineering and Technology
            </span>
            <span className="font-bold text-white text-xs tracking-tight truncate sm:hidden">
              MAMCET • IT Dept
            </span>
            <span className="hidden md:inline-flex px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-500/20 text-blue-300 border border-blue-400/30 shrink-0 whitespace-nowrap">
              IT Department
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] shrink-0">
            {!isSupabaseMode ? (
              <button
                type="button"
                onClick={() => setShowStaffModal(true)}
                className="px-2.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-blue-200 hover:text-white transition-colors text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Switch IT Staff</span>
                <span>↗</span>
              </button>
            ) : (
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-[10px] font-bold whitespace-nowrap">
                Verified Auth: {canonicalRole}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-16">
          {/* Brand Logo & Current Tenant Badge */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <div
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate(
                  currentUser
                    ? activeRole === 'superadmin'
                      ? 'superadmin-dashboard'
                      : activeRole === 'admin'
                      ? 'admin-dashboard'
                      : activeRole === 'staff' || activeRole === 'coordinator'
                      ? 'staff-dashboard'
                      : 'dashboard'
                    : 'landing'
                );
              }}
              className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20 group-hover:scale-105 transition-transform shrink-0">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-black text-slate-900 tracking-tight text-base sm:text-lg">
                    CAMPUS<span className="text-blue-600">FIX</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider uppercase bg-blue-100 text-blue-800">
                    AI
                  </span>
                </div>
                <p className="text-[10px] font-bold text-slate-500 tracking-tight hidden sm:block whitespace-nowrap">
                  Campus Issue Management
                </p>
              </div>
            </div>

            {/* Tenant Badge (xl+ only to keep phone/tablet/compact laptop bars airy) */}
            {currentView !== 'landing' && (
              <div
                onClick={() => {
                  if (!isSupabaseMode) setShowStaffModal(true);
                }}
                title={isSupabaseMode ? currentTenant.name : 'Click to view MAMCET IT Staff Directory & Persona Switcher'}
                className={`hidden xl:flex items-center gap-2 pl-3 border-l border-slate-200 min-w-0 shrink-0 ${
                  !isSupabaseMode ? 'cursor-pointer group hover:opacity-90 transition-opacity' : ''
                }`}
              >
                <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                  {currentTenant.code}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="text-xs font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors truncate max-w-[120px]">
                      {currentTenant.shortName}
                    </span>
                    {currentTenant.isDemoWorkspace && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-100 text-amber-900 border border-amber-200 shrink-0">
                        Demo Workspace
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono truncate max-w-[140px]">
                    {currentTenant.domain}
                  </p>
                </div>
                {!isSupabaseMode && (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
                )}
              </div>
            )}
          </div>

          {/* Center Navigation (lg+ Desktop; collapsed into mobile/tablet menu below 1024px) */}
          {currentView === 'landing' ? (
            <nav className="hidden lg:flex items-center space-x-1 lg:space-x-2 text-sm font-medium text-slate-600 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('landing')}
                className="px-3 py-2 rounded-lg hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isSupabaseMode && !isAuthenticated) {
                    onNavigate('login');
                    return;
                  }
                  if (!isSupabaseMode) {
                    switchRole('student');
                  }
                  onNavigate('dashboard');
                }}
                className="px-3 py-2 rounded-lg text-blue-700 bg-blue-50 hover:bg-blue-100 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSupabaseMode ? 'Open Portal' : 'M.A.M. CET Portal'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-3 py-2 rounded-lg hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer font-semibold text-slate-700 whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            </nav>
          ) : !isSupabaseMode ? (
            /* Live Demo Role Switcher (strictly disabled in Supabase authenticated mode) */
            <div className="hidden lg:flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200 shrink-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-2 shrink-0 whitespace-nowrap">
                Role:
              </span>
              <div className="flex items-center gap-1">
                {roles.map((r) => {
                  const Icon = r.icon;
                  const isActive = activeRole === r.id;
                  return (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => handleRoleClick(r.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white text-blue-700 shadow-xs border border-slate-200/80 font-bold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0">
              <Shield className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Role: {canonicalRole}</span>
            </div>
          )}

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Audio Chime Mute/Unmute Toggle (lg+ desktop; inside drawer on < lg) */}
            <button
              type="button"
              onClick={toggleAudioMute}
              title={isAudioMuted ? 'Unmute Audio Chimes' : 'Mute Audio Chimes'}
              aria-label={isAudioMuted ? 'Unmute Audio Chimes' : 'Mute Audio Chimes'}
              className={`hidden lg:inline-flex items-center justify-center p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                isAudioMuted
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-blue-50 border-blue-200 text-blue-700'
              }`}
            >
              {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Quick Demo Reset Pill Button (Local Demo Mode Only, lg+ desktop) */}
            {!isSupabaseMode && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Reset demo data to initial pristine campus state?')) {
                    resetDemoData();
                    onNavigate('dashboard');
                  }
                }}
                title="Reset Demo Data"
                className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reset</span>
              </button>
            )}

            {currentUser ? (
              <>
                {/* Notifications Bell */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      setMobileMenuOpen(false);
                      setShowNotifications((prev) => !prev);
                    }}
                    className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 relative transition-colors cursor-pointer shrink-0"
                    aria-label="Notifications"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadNotificationCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                        {unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Dropdown */}
                  {showNotifications && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 py-3 z-50 animate-in fade-in zoom-in-95">
                      <div className="flex items-center justify-between px-4 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">Notifications</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                            {unreadNotificationCount} new
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            setShowNotifications(false);
                            onNavigate('notifications');
                          }}
                          className="text-[11px] text-blue-600 hover:underline font-semibold cursor-pointer"
                        >
                          View all
                        </button>
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {recentNotifications.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-400">
                            No notifications yet
                          </div>
                        ) : (
                          recentNotifications.map((notif) => (
                            <div
                              key={notif.id}
                              onClick={() => {
                                markNotificationAsRead(notif.id);
                                setShowNotifications(false);
                                if (notif.complaintId) {
                                  onNavigate('complaint-detail', notif.complaintId);
                                }
                              }}
                              className={`p-3 hover:bg-slate-50 transition-colors cursor-pointer flex gap-2.5 ${
                                !notif.read ? 'bg-blue-50/40' : ''
                              }`}
                            >
                              <div
                                className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                                  !notif.read ? 'bg-blue-600' : 'bg-slate-300'
                                }`}
                              />
                              <div>
                                <h4 className="text-xs font-bold text-slate-900 leading-tight">
                                  {notif.title}
                                </h4>
                                <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                                  {notif.message}
                                </p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Avatar Menu */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifications(false);
                      setMobileMenuOpen(false);
                      setShowUserMenu((prev) => !prev);
                    }}
                    className="flex items-center gap-1.5 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                    aria-label="Account Menu"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center overflow-hidden">
                      {currentUser.avatar ? (
                        <img
                          src={currentUser.avatar}
                          alt={currentUser.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        currentUser.name[0]
                      )}
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 hidden sm:block" />
                  </button>

                  {/* Dropdown */}
                  {showUserMenu && (
                    <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900 leading-tight truncate">
                          {currentUser.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          {currentUser.email}
                        </p>
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-blue-100 text-blue-800">
                          {currentUser.role}
                        </span>
                      </div>

                      <div className="py-1 text-xs">
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            onNavigate('profile');
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 cursor-pointer"
                        >
                          <UserIcon className="w-3.5 h-3.5" />
                          <span>My Profile</span>
                        </button>
                        {!isSupabaseMode && (
                          <button
                            onClick={() => {
                              setShowUserMenu(false);
                              setShowStaffModal(true);
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 cursor-pointer"
                          >
                            <Users className="w-3.5 h-3.5 text-blue-600" />
                            <span>Switch Staff Persona</span>
                          </button>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-1">
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            logout();
                            onNavigate('login');
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-600 font-semibold text-xs flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}

            {/* Mobile / Tablet Menu Toggle (< 1024px) */}
            <button
              type="button"
              onClick={() => {
                setShowNotifications(false);
                setShowUserMenu(false);
                setMobileMenuOpen((prev) => !prev);
              }}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Collapsible Drawer (< 1024px) */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 py-3 space-y-3">
            {currentView === 'landing' ? (
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('landing');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (isSupabaseMode && !isAuthenticated) {
                      onNavigate('login');
                      return;
                    }
                    if (!isSupabaseMode) {
                      switchRole('student');
                    }
                    onNavigate('dashboard');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  {isSupabaseMode ? 'Open Portal' : 'M.A.M. CET Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('login');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Active Tenant Summary */}
                <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 block truncate">{currentTenant.shortName}</span>
                    <span className="text-[11px] text-slate-500 font-mono block truncate">{currentTenant.domain}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-blue-100 text-blue-800 text-[10px] font-bold shrink-0 whitespace-nowrap">
                    {isSupabaseMode ? canonicalRole : activeRole}
                  </span>
                </div>

                {/* Role Switcher on < lg when in local demo mode */}
                {!isSupabaseMode && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 block">
                      Switch Role
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {roles.map((r) => {
                        const Icon = r.icon;
                        const isActive = activeRole === r.id;
                        return (
                          <button
                            type="button"
                            key={r.id}
                            onClick={() => {
                              setMobileMenuOpen(false);
                              handleRoleClick(r.id);
                            }}
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                              isActive
                                ? 'bg-blue-50 border-blue-200 text-blue-700 font-bold'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate whitespace-nowrap">{r.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Secondary Actions */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      toggleAudioMute();
                    }}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isAudioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-blue-600" />}
                    <span>{isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}</span>
                  </button>

                  {!isSupabaseMode && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Reset demo data to initial pristine campus state?')) {
                          setMobileMenuOpen(false);
                          resetDemoData();
                          onNavigate('dashboard');
                        }
                      }}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Demo Data</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* IT Staff & Persona Switcher Modal (Local Demo Mode Only) */}
      {!isSupabaseMode && showStaffModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">MAMCET IT Department Staff Directory</h3>
                  <p className="text-[11px] text-slate-500">
                    Select a staff role to verify responsibility-based routing
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowStaffModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              <span className="text-[10px] font-black uppercase text-slate-500 block">IT Department Staff (5 Configured):</span>

              {[
                { key: 'analraj', name: 'Analraj Sir', responsibility: 'Network issues in the IT Department', designation: 'Not configured' },
                { key: 'mathumitha', name: 'Mathumitha Mam', responsibility: 'IT Department HOD', designation: 'IT Department HOD' },
                { key: 'lillypet', name: 'Lillypet Mam', responsibility: '2nd Year Class Coordinator', designation: 'Not configured' },
                { key: 'revathy', name: 'Revathy Mam', responsibility: '3rd Year Class Coordinator', designation: 'Not configured' },
                { key: 'priyanka', name: 'Priyanka Mam', responsibility: 'Final Year Class Coordinator • Placement • Outside-college activities', designation: 'Not configured' },
              ].map((staff) => {
                const isSelected = currentUser?.itStaffName === staff.name;
                return (
                  <div
                    key={staff.key}
                    onClick={() => handleStaffSelect(staff.key)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 shadow-xs ring-2 ring-blue-600/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <h4 className="text-xs font-black text-slate-900">{staff.name}</h4>
                      <p className="text-[11px] text-blue-700 font-bold">{staff.responsibility}</p>
                      <span className="text-[10px] text-slate-400 font-mono">Designation: {staff.designation}</span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Switch →'}
                    </span>
                  </div>
                );
              })}

              <span className="text-[10px] font-black uppercase text-slate-500 block pt-2">Portals:</span>

              {[
                { key: 'student', name: 'Student Portal', role: 'student', reg: 'IT Department Student' },
                { key: 'admin', name: 'Mathumitha Mam (HOD Portal)', role: 'admin', reg: 'IT Department HOD' },
              ].map((user) => (
                <div
                  key={user.key}
                  onClick={() => handleStaffSelect(user.key)}
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800">{user.name}</span>
                    <span className="text-[10px] text-slate-400 block font-mono">{user.reg}</span>
                  </div>
                  <span className="text-[10px] font-bold text-blue-600">Switch →</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
