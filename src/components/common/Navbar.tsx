import React, { useState } from 'react';
import {
  Bell,
  Sparkles,
  Shield,
  User as UserIcon,
  LogOut,
  RotateCcw,
  CheckCircle,
  Menu,
  X,
  ChevronDown,
  Building,
  GraduationCap,
  Wrench,
  Laptop,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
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
    logout,
    resetDemoData,
    unreadNotificationCount,
    notifications,
    markNotificationAsRead,
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const roles: { id: UserRole; label: string; icon: React.ElementType }[] = [
    { id: 'student', label: 'Student', icon: GraduationCap },
    { id: 'faculty', label: 'Faculty', icon: Laptop },
    { id: 'staff', label: 'Staff', icon: Wrench },
    { id: 'coordinator', label: 'Coordinator', icon: Building },
    { id: 'admin', label: 'Admin', icon: Shield },
    { id: 'superadmin', label: 'Super Admin', icon: Sparkles },
  ];

  const recentNotifications = notifications
    .filter((n) => n.targetRole === 'all' || n.targetRole === activeRole || !n.targetRole)
    .slice(0, 5);

  const handleRoleClick = (roleId: UserRole) => {
    switchRole(roleId);
    if (roleId === 'admin' || roleId === 'superadmin') {
      onNavigate('admin-dashboard');
    } else if (roleId === 'staff' || roleId === 'coordinator') {
      onNavigate('staff-dashboard');
    } else {
      onNavigate('dashboard');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div
            onClick={() => onNavigate(currentUser ? (activeRole === 'admin' || activeRole === 'superadmin' ? 'admin-dashboard' : activeRole === 'staff' || activeRole === 'coordinator' ? 'staff-dashboard' : 'dashboard') : 'landing')}
            className="flex items-center gap-3 cursor-pointer group select-none shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-slate-900 tracking-tight text-lg">
                  CAMPUS<span className="text-blue-600">FIX</span>
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wider uppercase bg-blue-100 text-blue-800">
                  AI
                </span>
              </div>
              <p className="text-[10px] font-bold text-slate-500 tracking-tight hidden sm:block">
                Report. Route. Resolve.
              </p>
            </div>
          </div>

          {/* Real-time Cross-Tab Broadcast Indicator */}
          <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Realtime Cross-Tab Active</span>
          </div>

          {/* Center Navigation if on Landing */}
          {currentView === 'landing' ? (
            <nav className="hidden md:flex items-center space-x-1 lg:space-x-3 text-sm font-medium text-slate-600">
              <button
                onClick={() => onNavigate('landing')}
                className="px-3 py-2 rounded-lg hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Home
              </button>
              <a
                href="#how-it-works"
                className="px-3 py-2 rounded-lg hover:text-blue-600 hover:bg-slate-50 transition-colors"
              >
                Workflow
              </a>
              <a
                href="#features"
                className="px-3 py-2 rounded-lg hover:text-blue-600 hover:bg-slate-50 transition-colors"
              >
                Features
              </a>
              <button
                onClick={() => onNavigate('report')}
                className="px-3 py-2 rounded-lg hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer font-semibold text-blue-600"
              >
                Report Issue
              </button>
            </nav>
          ) : (
            /* Live Demo Role Switcher in Navigation for all 6 roles */
            <div className="hidden lg:flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200 overflow-x-auto max-w-xl">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-2 shrink-0">
                Role:
              </span>
              <div className="flex items-center gap-1">
                {roles.map((r) => {
                  const Icon = r.icon;
                  const isActive = activeRole === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => handleRoleClick(r.id)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-blue-700 shadow-xs border border-slate-200/80 font-bold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Right Header Controls */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Quick Demo Reset Pill Button */}
            <button
              onClick={() => {
                if (window.confirm('Reset demo data to initial pristine campus complaints?')) {
                  resetDemoData();
                  onNavigate('dashboard');
                }
              }}
              title="Reset Demo Data to Initial State"
              className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo</span>
            </button>

            {currentUser ? (
              <>
                {/* Notifications Bell */}
                <div className="relative">
                  <button
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 relative transition-colors cursor-pointer"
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
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl py-3 z-50 animate-in fade-in slide-in-from-top-2">
                      <div className="flex items-center justify-between px-4 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">Notifications</span>
                          {unreadNotificationCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                              {unreadNotificationCount} new
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            setShowNotifications(false);
                            onNavigate('notifications');
                          }}
                          className="text-xs text-blue-600 hover:underline font-medium cursor-pointer"
                        >
                          View all
                        </button>
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {recentNotifications.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-400">
                            No notifications right now
                          </div>
                        ) : (
                          recentNotifications.map((notif) => (
                            <div
                              key={notif.id}
                              onClick={() => {
                                markNotificationAsRead(notif.id);
                                setShowNotifications(false);
                                onNavigate('complaint-detail', notif.complaintId);
                              }}
                              className={`p-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                                !notif.read ? 'bg-blue-50/40' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <h5 className="text-xs font-semibold text-slate-900">
                                  {notif.title}
                                </h5>
                                {!notif.read && (
                                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                                {notif.message}
                              </p>
                              <span className="text-[10px] text-slate-400 font-mono mt-1 block">
                                Ticket #{notif.ticketId}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Menu */}
                <div className="relative">
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <img
                      src={currentUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
                      alt={currentUser.name}
                      className="w-8 h-8 rounded-lg object-cover ring-1 ring-slate-200"
                    />
                    <div className="text-left hidden sm:block">
                      <span className="text-xs font-bold text-slate-800 block leading-tight">
                        {currentUser.name}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 capitalize">
                        {activeRole}
                      </span>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                  </button>

                  {/* User Dropdown */}
                  {showUserMenu && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                      </div>

                      <div className="py-1">
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            onNavigate('profile');
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <UserIcon className="w-4 h-4 text-slate-400" />
                          <span>Student Profile</span>
                        </button>
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            onNavigate('notifications');
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Bell className="w-4 h-4 text-slate-400" />
                          <span>Notification Center</span>
                        </button>
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            resetDemoData();
                            onNavigate('dashboard');
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4 text-amber-500" />
                          <span>Reset Demo Data</span>
                        </button>
                      </div>

                      <div className="pt-1 border-t border-slate-100">
                        <button
                          onClick={() => {
                            setShowUserMenu(false);
                            logout();
                            onNavigate('login');
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-red-500" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onNavigate('login')}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Log In
                </button>
                <button
                  onClick={() => onNavigate('report')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                >
                  Report Problem
                </button>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-3">
          {/* Role switcher for mobile */}
          <div className="bg-slate-100 p-2 rounded-xl">
            <span className="text-[11px] font-bold uppercase text-slate-500 block mb-1.5 px-1">
              Select Demo Role
            </span>
            <div className="grid grid-cols-3 gap-1">
              {roles.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    handleRoleClick(r.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`py-1.5 text-xs font-bold rounded-lg ${
                    activeRole === r.id ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 bg-white/70'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('dashboard');
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Student Dashboard
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('report');
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-blue-600 bg-blue-50/60"
            >
              Report a Problem (AI)
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('admin-dashboard');
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Admin Dashboard
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('staff-dashboard');
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Department Staff Dashboard
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
