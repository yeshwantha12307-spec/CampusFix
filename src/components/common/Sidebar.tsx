import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  Bell,
  User,
  Wrench,
  CheckSquare,
  BarChart3,
  ListFilter,
  Building2,
  PieChart,
  Shield,
  Sparkles,
  Inbox,
  LogOut,
  HelpCircle,
  QrCode,
  Crown,
  MapPin,
  ArrowRightLeft,
  Recycle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentView, onNavigate }) => {
  const { activeRole, currentUser, unreadNotificationCount, currentTenant, logout, reassignmentRequests } = useApp();

  const pendingReassignments = (reassignmentRequests || []).filter(
    (r) => r.status === 'Pending' || r.status === 'Pending Approval'
  ).length;

  interface NavItem {
    id: string;
    label: string;
    icon: React.ElementType;
    badge?: number;
    highlight?: boolean;
  }

  const getNavItems = (): NavItem[] => {
    if (activeRole === 'superadmin') {
      return [
        { id: 'superadmin-dashboard', label: 'Platform Multi-Tenant', icon: Crown, highlight: true },
        { id: 'admin-dashboard', label: 'College Governance', icon: Shield },
        { id: 'admin-routing', label: 'Cross-Dept Routing', icon: ArrowRightLeft, badge: pendingReassignments || undefined, highlight: true },
        { id: 'ewaste-prediction', label: 'E-Waste Prediction Hub', icon: Recycle, highlight: true },
        { id: 'admin-complaints', label: 'All Complaints', icon: ListFilter },
        { id: 'admin-locations', label: 'Campus Locations & QRs', icon: QrCode },
        { id: 'report', label: 'Report Problem', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'admin') {
      return [
        { id: 'admin-dashboard', label: 'Admin Overview', icon: BarChart3 },
        { id: 'admin-routing', label: 'Cross-Dept Routing', icon: ArrowRightLeft, badge: pendingReassignments || undefined, highlight: true },
        { id: 'ewaste-prediction', label: 'E-Waste Prediction Hub', icon: Recycle, highlight: true },
        { id: 'admin-complaints', label: 'All Complaints', icon: ListFilter },
        { id: 'admin-locations', label: 'Campus Locations & QRs', icon: QrCode },
        { id: 'report', label: 'Report Incident', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'coordinator') {
      return [
        { id: 'staff-dashboard', label: 'Department Triage', icon: Inbox },
        { id: 'admin-routing', label: 'Cross-Dept Routing', icon: ArrowRightLeft, badge: pendingReassignments || undefined },
        { id: 'ewaste-prediction', label: 'E-Waste Prediction Hub', icon: Recycle, highlight: true },
        { id: 'admin-complaints', label: 'Campus Tickets', icon: ListFilter },
        { id: 'admin-locations', label: 'Campus Locations', icon: MapPin },
        { id: 'report', label: 'Report Issue', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'staff') {
      return [
        { id: 'staff-dashboard', label: 'Work Orders Queue', icon: Inbox },
        { id: 'ewaste-prediction', label: 'E-Waste Hub', icon: Recycle },
        { id: 'report', label: 'Report Issue', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'faculty') {
      return [
        { id: 'dashboard', label: 'Faculty Dashboard', icon: LayoutDashboard },
        { id: 'ewaste-prediction', label: 'Lab E-Waste AI', icon: Recycle, highlight: true },
        { id: 'report', label: 'Report Issue / Lab', icon: Sparkles, highlight: true },
        { id: 'my-complaints', label: 'My Reported Issues', icon: ClipboardList },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
        { id: 'profile', label: 'Faculty Profile', icon: User },
      ];
    }

    // Default: Student
    return [
      { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
      { id: 'ewaste-prediction', label: 'Green Campus E-Waste', icon: Recycle },
      { id: 'report', label: 'Report Problem', icon: Sparkles, highlight: true },
      { id: 'my-complaints', label: 'My Complaints', icon: ClipboardList },
      { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      { id: 'profile', label: 'Student Profile', icon: User },
    ];
  };

  const navItems = getNavItems();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col md:w-56 lg:w-64 bg-white border-r border-slate-200/80 min-h-[calc(100vh-4rem)] p-4 shrink-0">
        {/* Active Tenant Card (Prompt Requirement 4: All pages display currently selected college) */}
        <div className="mb-4 p-3 rounded-2xl bg-gradient-to-br from-blue-50/70 to-indigo-50/50 border border-blue-100">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-extrabold text-blue-700 uppercase tracking-wider">
              Active College
            </span>
            {currentTenant.isDemoWorkspace && (
              <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-amber-200/60 text-amber-900">
                Demo
              </span>
            )}
          </div>
          <h4 className="text-xs font-black text-slate-900 leading-snug line-clamp-2">
            {currentTenant.name}
          </h4>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono mt-1">
            <span>ID: {currentTenant.id}</span>
          </div>
        </div>

        {/* User Identity Pill */}
        <div className="mb-5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-2xs">
              {currentUser?.name ? currentUser.name[0] : activeRole[0]}
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900 capitalize block leading-tight truncate max-w-[125px]">
                {currentUser?.name || 'User'}
              </span>
              <span className="text-[10px] font-medium text-slate-500 capitalize">
                {activeRole === 'superadmin' ? 'Super Admin' : activeRole === 'admin' ? 'College Admin' : activeRole}
              </span>
            </div>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-100 shrink-0" />
        </div>

        {/* Navigation Items */}
        <div className="space-y-1 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 py-1">
            Menu Navigation
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : item.highlight
                    ? 'bg-blue-50 text-blue-700 hover:bg-blue-100/70 border border-blue-100'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : item.highlight ? 'text-blue-600' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? 'bg-white text-blue-700' : 'bg-blue-600 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Helper Info */}
        <div className="pt-3 border-t border-slate-100">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span className="font-medium">Cross-Tab Realtime</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-1.5 flex items-center justify-around shadow-lg">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center py-1 px-2 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-blue-600 font-bold' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1.5 w-3.5 h-3.5 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="truncate max-w-[60px] mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};
