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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentView, onNavigate }) => {
  const { activeRole, currentUser, unreadNotificationCount, logout } = useApp();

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
        { id: 'admin-dashboard', label: 'Executive Governance', icon: Shield },
        { id: 'admin-complaints', label: 'All Complaints', icon: ListFilter },
        { id: 'report', label: 'Report Incident', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'admin') {
      return [
        { id: 'admin-dashboard', label: 'Admin Overview', icon: BarChart3 },
        { id: 'admin-complaints', label: 'All Complaints', icon: ListFilter },
        { id: 'report', label: 'Report Incident', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'coordinator') {
      return [
        { id: 'staff-dashboard', label: 'Department Triage', icon: Inbox },
        { id: 'admin-complaints', label: 'Campus Tickets', icon: ListFilter },
        { id: 'report', label: 'Report Issue', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'staff') {
      return [
        { id: 'staff-dashboard', label: 'Work Orders Queue', icon: Inbox },
        { id: 'report', label: 'Report Issue', icon: PlusCircle },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
      ];
    }

    if (activeRole === 'faculty') {
      return [
        { id: 'dashboard', label: 'Faculty Dashboard', icon: LayoutDashboard },
        { id: 'report', label: 'Report Issue / Lab', icon: Sparkles, highlight: true },
        { id: 'my-complaints', label: 'My Reported Issues', icon: ClipboardList },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
        { id: 'profile', label: 'Faculty Profile', icon: User },
      ];
    }

    // Default: Student
    return [
      { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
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
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200/80 min-h-[calc(100vh-4rem)] p-4 shrink-0">
        {/* Role Identity Tag */}
        <div className="mb-6 p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
              {currentUser?.name ? currentUser.name[0] : activeRole[0]}
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900 capitalize block leading-tight truncate max-w-[130px]">
                {currentUser?.name || 'User'}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {activeRole === 'superadmin' ? 'Super Admin' : activeRole === 'coordinator' ? 'Dept Coordinator' : activeRole === 'faculty' ? 'Faculty Portal' : activeRole === 'staff' ? 'Maintenance Staff' : activeRole === 'admin' ? 'Campus Admin' : 'Student Portal'}
              </span>
            </div>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-100" />
        </div>

        {/* Navigation Items */}
        <div className="space-y-1.5 flex-1">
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
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : item.highlight
                    ? 'bg-blue-50 text-blue-700 hover:bg-blue-100/70 border border-blue-100'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : item.highlight ? 'text-blue-600' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
        <div className="pt-4 border-t border-slate-100">
          <div className="p-3 rounded-xl bg-gradient-to-br from-blue-50/50 to-indigo-50/50 border border-blue-100">
            <div className="flex items-center gap-1.5 text-blue-800 text-xs font-bold mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CampusFix AI v2.4</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-normal">
              Autonomous neural routing with 96% classification accuracy.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1 shadow-lg">
        <div className="flex items-center justify-around">
          {navItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center py-1.5 px-3 rounded-lg relative ${
                  isActive ? 'text-blue-600 font-bold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[10px]">{item.label.split(' ')[0]}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute top-1 right-2 w-3.5 h-3.5 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
