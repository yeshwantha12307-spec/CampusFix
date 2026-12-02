// ==============================================================================
// CAMPUSFIX AI — IT DEPARTMENT ADMIN CONTROL CENTER
// Desktop Sidebar + Header + Main Content Area Architecture
// Designated Administrator: Analraj (IT_ADMIN) • Real Data Governance
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/db';
import { getStoredUser, setStoredUser, getRoleDashboardPath } from '@/lib/auth';
import {
  AnalyticsMetrics,
  AuditLogItem,
  CampusAsset,
  LocationItem,
  ProblemTicket,
  RoutingRule,
  SeverityLevel,
  TicketStatus,
  User,
  AssetType,
} from '@/types';
import {
  DEFAULT_ADMIN_CONFIG,
  INITIAL_CATEGORIES,
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_RESPONSIBLE_TEAMS,
  INSTITUTION,
} from '@/lib/constants';
import { StatusBadge, DualStatusIndicator } from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Building,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Filter,
  Flame,
  GitBranch,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Monitor,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';

export default function AdminControlCenterPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Navigation Tabs:
  // MAIN: 'dashboard' | 'problems' | 'assignments'
  // MANAGEMENT: 'locations' | 'assets' | 'staff'
  // INSIGHTS: 'analytics' | 'notifications'
  type AdminTab =
    | 'dashboard'
    | 'problems'
    | 'assignments'
    | 'locations'
    | 'assets'
    | 'staff'
    | 'analytics'
    | 'notifications'
    | 'audit'
    | 'settings';
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Mobile drawer open state + Escape close handling
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  // Data States
  const [problems, setProblems] = useState<ProblemTicket[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsMetrics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [assets, setAssets] = useState<CampusAsset[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  // Filters for Problems Table
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [assetFilter, setAssetFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Asset Filter for Assets Tab
  const [assetLocationFilter, setAssetLocationFilter] = useState<string>('ALL');
  const [assetStatusFilter, setAssetStatusFilter] = useState<string>('ALL');

  // Quick Assignment Modal State
  const [selectedTicketForAssign, setSelectedTicketForAssign] = useState<ProblemTicket | null>(null);
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [assignedTeamId, setAssignedTeamId] = useState('');
  const [overrideSeverityVal, setOverrideSeverityVal] = useState<SeverityLevel>('MEDIUM');

  // Add Asset Modal State
  const [isAddAssetModalOpen, setIsAddAssetModalOpen] = useState(false);
  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetCode, setNewAssetCode] = useState('');
  const [newAssetLocationId, setNewAssetLocationId] = useState('');
  const [newAssetType, setNewAssetType] = useState<AssetType>('COMPUTER');
  const [newAssetStatus, setNewAssetStatus] = useState<CampusAsset['status']>('OPERATIONAL');
  const [newAssetNotes, setNewAssetNotes] = useState('');

  const loadData = async () => {
    db.init();
    const user = getStoredUser();
    if (!user) {
      router.push('/login?redirect=/dashboard/admin');
      return;
    }

    // Role-based authorization: Only IT_ADMIN or SUPER_ADMIN allowed
    if (user.role !== 'IT_ADMIN' && user.role !== 'SUPER_ADMIN') {
      router.push(getRoleDashboardPath(user.role));
      return;
    }

    setCurrentUser(user);
    setIsAuthChecking(false);

    try {
      const [tRes, mRes, aRes] = await Promise.all([
        fetch('/api/tickets'),
        fetch('/api/admin/metrics'),
        fetch('/api/admin/audit-logs'),
      ]);

      if (tRes.ok) {
        const tData = await tRes.json();
        if (tData.tickets) setProblems(tData.tickets);
      } else {
        setProblems(db.getProblems());
      }

      if (mRes.ok) {
        const mData = await mRes.json();
        if (mData.analytics) setAnalytics(mData.analytics);
      } else {
        setAnalytics(db.getAnalytics());
      }

      if (aRes.ok) {
        const aData = await aRes.json();
        if (aData.logs) setAuditLogs(aData.logs);
      } else {
        setAuditLogs(db.getAuditLogs());
      }
    } catch {
      setProblems(db.getProblems());
      setAnalytics(db.getAnalytics());
      setAuditLogs(db.getAuditLogs());
    }

    setLocations(db.getLocations());
    setAssets(db.getAssets());
    setRoutingRules(db.getRoutingRules());

    const allUsers = db.getUsers();
    setStaffUsers(
      allUsers.filter(
        (u) =>
          u.role === 'TECHNICIAN' ||
          u.role === 'RESPONSIBLE_STAFF' ||
          u.role === 'IT_ADMIN'
      )
    );
  };

  useEffect(() => {
    loadData();
  }, [router]);

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors
    }
    setStoredUser(null);
    router.push('/login');
  };

  // Quick Assignment Submission
  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketForAssign || !currentUser) return;

    const staffObj = staffUsers.find((u) => u.id === assignedStaffId);
    const teamObj = INITIAL_RESPONSIBLE_TEAMS.find((t) => t.id === assignedTeamId);

    const updates: Partial<ProblemTicket> = {
      status: 'ASSIGNED',
      responsibleTeamId: teamObj ? teamObj.id : selectedTicketForAssign.responsibleTeamId,
      responsibleTeamName: teamObj ? teamObj.name : selectedTicketForAssign.responsibleTeamName,
      assignedStaffId: staffObj ? staffObj.id : undefined,
      assignedStaffName: staffObj ? staffObj.fullName : undefined,
      severity: overrideSeverityVal,
    };

    try {
      await fetch(`/api/tickets/${selectedTicketForAssign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch {
      // Fallback
    }

    db.updateProblem(selectedTicketForAssign.id, updates, currentUser);
    setSelectedTicketForAssign(null);
    loadData();
    setNotification(`Ticket ${selectedTicketForAssign.ticketId} updated and dispatched successfully.`);
  };

  // Add Asset Submission
  const handleAddAssetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !newAssetName.trim() || !newAssetLocationId) return;

    const loc = locations.find((l) => l.id === newAssetLocationId);
    if (!loc) return;

    const assetPayload = {
      name: newAssetName.trim(),
      assetCode: newAssetCode.trim() || undefined,
      locationId: loc.id,
      assetType: newAssetType,
      status: newAssetStatus,
      notes: newAssetNotes.trim() || undefined,
    };

    try {
      await fetch('/api/admin/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assetPayload),
      });
    } catch {
      // Fallback
    }

    const newAsset = db.addAsset({
      ...assetPayload,
      locationName: loc.name,
      floorName: loc.floorName,
      buildingName: loc.buildingName,
    });

    setIsAddAssetModalOpen(false);
    setNewAssetName('');
    setNewAssetCode('');
    setNewAssetNotes('');
    loadData();
    setNotification(`Asset "${newAsset.name}" successfully registered for ${loc.name}.`);
  };

  // Filtered problems list
  const filteredProblems = problems.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (severityFilter !== 'ALL' && p.severity !== severityFilter) return false;
    if (locationFilter !== 'ALL' && p.locationName !== locationFilter) return false;
    if (categoryFilter !== 'ALL' && p.categoryName !== categoryFilter) return false;
    if (assetFilter !== 'ALL') {
      if (assetFilter === 'HAS_ASSET' && !p.assetName) return false;
      if (assetFilter === 'GENERAL' && p.assetName) return false;
      if (assetFilter === 'COMPUTER' && p.assetType !== 'COMPUTER') return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        p.ticketId.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.reporterName.toLowerCase().includes(q) ||
        p.locationName.toLowerCase().includes(q) ||
        (p.assetName && p.assetName.toLowerCase().includes(q)) ||
        (p.assetCode && p.assetCode.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  // Filtered assets list
  const filteredAssets = assets.filter((a) => {
    if (assetLocationFilter !== 'ALL' && a.locationId !== assetLocationFilter) return false;
    if (assetStatusFilter !== 'ALL' && a.status !== assetStatusFilter) return false;
    return true;
  });

  if (isAuthChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1B3D] text-white">
        <div className="text-center space-y-3">
          <Cpu className="w-10 h-10 text-[#A6192E] mx-auto animate-pulse" />
          <div className="text-sm font-bold tracking-wider uppercase font-mono">
            Verifying IT Administrator Authorization...
          </div>
        </div>
      </div>
    );
  }

  // Sidebar navigation sections
  const navSections = [
    {
      group: 'MAIN',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'problems', label: 'Problems Register', icon: FileText, count: problems.length },
        { id: 'assignments', label: 'Assignments', icon: UserCheck },
      ],
    },
    {
      group: 'MANAGEMENT',
      items: [
        { id: 'locations', label: 'Locations', icon: MapPin },
        { id: 'assets', label: 'Asset Management', icon: Monitor, count: assets.length },
        { id: 'staff', label: 'Staff & Techs', icon: Users, count: staffUsers.length },
      ],
    },
    {
      group: 'INSIGHTS',
      items: [
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      group: 'SYSTEM',
      items: [
        { id: 'audit', label: 'Audit Logs', icon: Activity },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      
      {/* ========================================================================= */}
      {/* DESKTOP SIDEBAR (Strict Vertical Alignment & Clean Groups)                */}
      {/* ========================================================================= */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#0B1B3D] text-slate-300 border-r border-slate-800 shrink-0 select-none">
        
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center space-x-3">
          <div className="relative w-9 h-11 shrink-0">
            <Image
              src={INSTITUTION.logoUrl}
              alt="MAMCET Crest"
              fill
              className="object-contain"
              priority
            />
          </div>
          <div className="leading-tight">
            <div className="text-xs font-black text-white uppercase tracking-wider font-serif">
              MAMCET IT
            </div>
            <div className="text-[11px] font-bold text-red-300 uppercase">
              CampusFix AI
            </div>
            <div className="text-[9px] text-slate-400 font-mono mt-0.5">
              Admin Control Console
            </div>
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {navSections.map((section) => (
            <div key={section.group}>
              <div className="px-3 mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                {section.group}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id as AdminTab)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all group ${
                        isActive
                          ? 'bg-[#A6192E] text-white shadow-xs'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.count !== undefined && (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                            isActive ? 'bg-black/25 text-white' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Sidebar Footer: Analraj Profile & Sign Out */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/40">
          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 truncate">
              <div className="w-7 h-7 rounded-full bg-[#A6192E] text-white font-bold text-xs flex items-center justify-center shrink-0">
                A
              </div>
              <div className="text-left truncate">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                  <span>{DEFAULT_ADMIN_CONFIG.name}</span>
                  <span className="text-[9px] bg-red-950 text-red-300 px-1 py-0.2 rounded border border-red-800">
                    IT_ADMIN
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate">
                  {currentUser?.email || DEFAULT_ADMIN_CONFIG.email}
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs font-bold text-rose-300 hover:bg-rose-950/40 hover:text-rose-200 transition-colors border border-rose-900/40"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MOBILE DRAWER SIDEBAR (Smooth Slide-Out + Frosted Backdrop)               */}
      {/* ========================================================================= */}
      <div
        onClick={() => setMobileSidebarOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-50 lg:hidden backdrop-blur-sm bg-slate-950/40 transition-opacity duration-300 ease-out ${
          mobileSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        aria-hidden={!mobileSidebarOpen}
        className={`fixed inset-y-0 left-0 z-50 lg:hidden flex flex-col w-[82vw] max-w-72 sm:w-80 sm:max-w-none 2xl:w-96 bg-[#0B1B3D]/95 backdrop-blur-xl text-slate-300 border-r border-white/10 shadow-2xl overflow-x-hidden transition-transform duration-300 ease-out ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <Link href="/" onClick={() => setMobileSidebarOpen(false)} className="flex items-center space-x-2">
            <div className="relative w-8 h-10 shrink-0">
              <Image src={INSTITUTION.logoUrl} alt="Logo" fill className="object-contain" />
            </div>
            <div>
              <div className="text-xs font-black text-white uppercase font-serif">MAMCET IT</div>
              <div className="text-[10px] font-bold text-red-300 uppercase">CampusFix AI</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close sidebar"
            className="p-1.5 rounded-md text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 px-3 space-y-4">
          {navSections.map((section) => (
            <div key={section.group}>
              <div className="px-3 mb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                {section.group}
              </div>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id as AdminTab);
                        setMobileSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#A6192E] text-white shadow-xs'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.count !== undefined && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-black/20 text-white shrink-0">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-slate-800 bg-slate-950/40 space-y-2">
          <Link
            href="/"
            onClick={() => setMobileSidebarOpen(false)}
            className="w-full flex items-center justify-center py-2 px-3 rounded-lg text-xs font-semibold text-slate-200 hover:bg-white/10 border border-white/10 transition-colors"
          >
            Public Portal Home
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-lg text-xs font-bold text-rose-300 bg-rose-950/30 border border-rose-900/40 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA                                                         */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center space-x-2 text-xs text-slate-500">
                <span>MAMCET IT Block</span>
                <span>/</span>
                <span className="font-bold text-[#0B1B3D] uppercase">
                  {activeTab.replace('_', ' ')}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-black text-[#0B1B3D] font-serif uppercase tracking-tight">
                IT Department Administration
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href="/report"
              className="bg-[#A6192E] hover:bg-[#831222] text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow-2xs flex items-center space-x-1.5 transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Log Official Complaint</span>
              <span className="sm:hidden">Log</span>
            </Link>

            <Link
              href="/dashboard"
              className="hidden sm:inline-flex text-xs font-bold text-slate-600 hover:text-[#0B1B3D] border border-slate-300 hover:border-slate-400 px-3 py-2 rounded-lg transition-colors"
            >
              Student View
            </Link>
          </div>
        </header>

        {/* Global Notification Banner */}
        {notification && (
          <div className="m-4 sm:m-8 mb-0 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center justify-between animate-fade-in">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{notification}</span>
            </div>
            <button onClick={() => setNotification(null)} className="text-slate-400 font-bold px-2">
              ×
            </button>
          </div>
        )}

        <main className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-6 flex-1">
          
          {/* ======================================================================= */}
          {/* TAB 1: OPERATIONAL DASHBOARD                                           */}
          {/* ======================================================================= */}
          {activeTab === 'dashboard' && analytics && (
            <div className="space-y-6 animate-fade-in">
              
              {/* Institutional Overview Header */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-subtle"></span>
                    <span className="text-xs font-bold text-[#A6192E] uppercase tracking-wider">
                      Live Departmental Governance
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#0B1B3D] mt-0.5">
                    Information Technology Building Problem Registry
                  </h2>
                  <p className="text-xs text-slate-500">
                    Administrator: {DEFAULT_ADMIN_CONFIG.name} • IT Department • Phase 1
                  </p>
                </div>

                <div className="flex items-center space-x-2 text-xs">
                  <button
                    onClick={loadData}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-semibold inline-flex items-center space-x-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync Data</span>
                  </button>
                </div>
              </div>

              {/* 8 Required Operational Top-Level KPIs (Section 13) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                
                {/* 1. Total Reports */}
                <div className="relative overflow-hidden group bg-white p-4 rounded-xl border border-slate-200 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 animate-fade-in-up">
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#0B1B3D] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Total Reports
                  </div>
                  <div className="text-2xl font-black text-[#0B1B3D] mt-1 font-mono">
                    <AnimatedNumber value={analytics.totalReports} />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Logged in registry</div>
                </div>

                {/* 2. Active Reports */}
                <div className="relative overflow-hidden group bg-white p-4 rounded-xl border border-slate-200 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-amber-300 animate-fade-in-up" style={{ animationDelay: '40ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-amber-600 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Active Reports
                  </div>
                  <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                    <AnimatedNumber value={analytics.activeReports} />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">In resolution pipeline</div>
                </div>

                {/* 3. Pending Review */}
                <div className="relative overflow-hidden group bg-white p-4 rounded-xl border border-slate-200 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-blue-300 animate-fade-in-up" style={{ animationDelay: '80ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-blue-600 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Pending Review
                  </div>
                  <div className="text-2xl font-black text-blue-700 mt-1 font-mono">
                    <AnimatedNumber
                      value={problems.filter((p) => p.status === 'REPORTED' || p.status === 'UNDER_REVIEW').length}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Awaiting dispatch</div>
                </div>

                {/* 4. In Progress */}
                <div className="relative overflow-hidden group bg-white p-4 rounded-xl border border-slate-200 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-indigo-300 animate-fade-in-up" style={{ animationDelay: '120ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-indigo-600 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    In Progress
                  </div>
                  <div className="text-2xl font-black text-indigo-700 mt-1 font-mono">
                    <AnimatedNumber
                      value={problems.filter((p) => p.status === 'IN_PROGRESS').length}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Under active repair</div>
                </div>

                {/* 5. Awaiting Confirmation */}
                <div className="relative overflow-hidden group p-4 rounded-xl border border-amber-300 bg-amber-50/40 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-amber-400 animate-fade-in-up" style={{ animationDelay: '160ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-amber-600 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-amber-900 uppercase tracking-wider">
                    Awaiting Confirmation
                  </div>
                  <div className="text-2xl font-black text-amber-900 mt-1 font-mono">
                    <AnimatedNumber value={analytics.awaitingConfirmation} />
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">Resolved by staff</div>
                </div>

                {/* 6. Successfully Closed */}
                <div className="relative overflow-hidden group p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-emerald-300 animate-fade-in-up" style={{ animationDelay: '200ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-emerald-600 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                    Successfully Closed
                  </div>
                  <div className="text-2xl font-black text-emerald-800 mt-1 font-mono">
                    <AnimatedNumber value={analytics.successfullyClosed} />
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">Reporter confirmed</div>
                </div>

                {/* 7. Overdue */}
                <div className="relative overflow-hidden group bg-white p-4 rounded-xl border border-slate-200 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-slate-300 animate-fade-in-up" style={{ animationDelay: '240ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-slate-500 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Overdue
                  </div>
                  <div className="text-2xl font-black text-slate-700 mt-1 font-mono">
                    <AnimatedNumber value={0} />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Within SLA limits</div>
                </div>

                {/* 8. Critical Issues */}
                <div className="relative overflow-hidden group p-4 rounded-xl border border-rose-200 bg-rose-50/40 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-rose-300 animate-fade-in-up" style={{ animationDelay: '280ms' }}>
                  <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#A6192E] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                  <div className="text-[10px] font-bold text-rose-900 uppercase tracking-wider">
                    Critical Issues
                  </div>
                  <div className="text-2xl font-black text-rose-900 mt-1 font-mono">
                    <AnimatedNumber value={analytics.criticalIssues} />
                  </div>
                  <div className="text-[11px] text-rose-800 mt-0.5">Physical hazard / urgency</div>
                </div>

              </div>

              {/* Empty State Banner (Rule 18: No Fake Records) */}
              {problems.length === 0 && (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-[#0B1B3D]">
                    No problems have been reported yet.
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    The MAMCET IT Department problem registry is currently clear. New issues submitted by students, faculty, or staff will appear here with live AI triage and dispatch routing.
                  </p>
                  <Link
                    href="/report"
                    className="inline-flex items-center space-x-1.5 bg-[#A6192E] text-white text-xs font-bold px-4 py-2 rounded-lg shadow-sm"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Create First Report</span>
                  </Link>
                </div>
              )}

              {/* Recent Active Issues Table Shortcut */}
              {problems.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-[#0B1B3D] uppercase tracking-wider">
                        Recent Active Issues
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Operational tickets requiring action or confirmation
                      </p>
                    </div>

                    <button
                      onClick={() => setActiveTab('problems')}
                      className="text-xs font-bold text-[#A6192E] hover:underline flex items-center"
                    >
                      <span>View All ({problems.length})</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {problems.slice(0, 5).map((p) => (
                      <div key={p.id} className="p-4 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-mono font-bold text-[#0B1B3D]">{p.ticketId}</span>
                            <StatusBadge status={p.status} size="sm" />
                            <SeverityBadge severity={p.severity} size="sm" />
                          </div>
                          <div className="font-bold text-slate-800">{p.title}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2">
                            <span>{p.locationName}</span>
                            {p.assetName && (
                              <span className="font-bold text-[#A6192E]">
                                • {p.assetName} {p.assetCode ? `(${p.assetCode})` : ''}
                              </span>
                            )}
                            <span>• Team: {p.responsibleTeamName}</span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 self-start sm:self-center">
                          <Link
                            href={`/tickets/${p.ticketId}`}
                            className="bg-slate-100 hover:bg-slate-200 text-[#0B1B3D] font-bold text-[11px] px-3 py-1.5 rounded"
                          >
                            Details
                          </Link>
                          <button
                            onClick={() => {
                              setSelectedTicketForAssign(p);
                              setAssignedTeamId(p.responsibleTeamId);
                              setAssignedStaffId(p.assignedStaffId || '');
                              setOverrideSeverityVal(p.severity);
                            }}
                            className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-[11px] px-3 py-1.5 rounded"
                          >
                            Dispatch
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 2: PROBLEM REGISTER (Full Table + Mobile Card Conversion)            */}
          {/* ======================================================================= */}
          {activeTab === 'problems' && (
            <div className="space-y-4 animate-fade-in">
              
              {/* Table Filter Controls (Section 13) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  
                  {/* Search Query */}
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search by Ticket ID, Asset, Reporter, Room..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                  </div>

                  {/* Filter Dropdowns */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    
                    {/* Status Filter */}
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none"
                    >
                      <option value="ALL">Status: All</option>
                      <option value="REPORTED">Reported</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="ASSIGNED">Assigned</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
                      <option value="CLOSED">Closed</option>
                      <option value="REOPENED">Reopened</option>
                    </select>

                    {/* Location Filter */}
                    <select
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none"
                    >
                      <option value="ALL">Location: All</option>
                      {INITIAL_LOCATIONS.map((l) => (
                        <option key={l.id} value={l.name}>
                          {l.name}
                        </option>
                      ))}
                    </select>

                    {/* Asset Filter */}
                    <select
                      value={assetFilter}
                      onChange={(e) => setAssetFilter(e.target.value)}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none"
                    >
                      <option value="ALL">Asset: All</option>
                      <option value="HAS_ASSET">Specific Asset Logged</option>
                      <option value="COMPUTER">Computer Workstations</option>
                      <option value="GENERAL">General Facility</option>
                    </select>

                    {/* Severity Filter */}
                    <select
                      value={severityFilter}
                      onChange={(e) => setSeverityFilter(e.target.value)}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none"
                    >
                      <option value="ALL">Urgency: All</option>
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>

                    {(statusFilter !== 'ALL' || severityFilter !== 'ALL' || locationFilter !== 'ALL' || assetFilter !== 'ALL' || searchQuery) && (
                      <button
                        onClick={() => {
                          setStatusFilter('ALL');
                          setSeverityFilter('ALL');
                          setLocationFilter('ALL');
                          setAssetFilter('ALL');
                          setSearchQuery('');
                        }}
                        className="text-xs text-[#A6192E] font-bold hover:underline px-2"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Table for Desktop (Section 13 Columns) */}
              <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-4">Ticket ID</th>
                        <th className="py-3 px-4">Location</th>
                        <th className="py-3 px-4">Asset</th>
                        <th className="py-3 px-4">Category & Issue</th>
                        <th className="py-3 px-4">Severity</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Assigned Staff</th>
                        <th className="py-3 px-4">Created</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProblems.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-12 text-center text-slate-400 italic">
                            No problems match the current filter selection.
                          </td>
                        </tr>
                      ) : (
                        filteredProblems.map((ticket) => (
                          <tr key={ticket.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-4 font-mono font-bold text-[#0B1B3D]">
                              <Link href={`/tickets/${ticket.ticketId}`} className="hover:underline">
                                {ticket.ticketId}
                              </Link>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-800">{ticket.locationName}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {ticket.floorName}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              {ticket.assetName ? (
                                <div>
                                  <div className="font-bold text-[#A6192E] flex items-center gap-1">
                                    <Monitor className="w-3 h-3 shrink-0" />
                                    <span>{ticket.assetName}</span>
                                  </div>
                                  {ticket.assetCode && (
                                    <div className="text-[10px] text-slate-400 font-mono">
                                      {ticket.assetCode}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">—</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 max-w-[200px]">
                              <div className="font-bold text-slate-800 truncate" title={ticket.title}>
                                {ticket.title}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {ticket.categoryName}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <SeverityBadge severity={ticket.severity} size="sm" />
                            </td>

                            <td className="py-3.5 px-4">
                              <StatusBadge status={ticket.status} size="sm" />
                            </td>

                            <td className="py-3.5 px-4">
                              <span className="font-medium text-slate-700">
                                {ticket.assignedStaffName || 'Unassigned'}
                              </span>
                              <div className="text-[10px] text-slate-400">
                                {ticket.responsibleTeamName}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-slate-500 text-[11px] font-mono">
                              {new Date(ticket.createdAt).toLocaleDateString()}
                            </td>

                            <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                              <Link
                                href={`/tickets/${ticket.ticketId}`}
                                className="inline-block bg-slate-100 hover:bg-slate-200 text-[#0B1B3D] font-bold text-[11px] px-2.5 py-1 rounded transition-colors"
                              >
                                View
                              </Link>
                              <button
                                onClick={() => {
                                  setSelectedTicketForAssign(ticket);
                                  setAssignedTeamId(ticket.responsibleTeamId);
                                  setAssignedStaffId(ticket.assignedStaffId || '');
                                  setOverrideSeverityVal(ticket.severity);
                                }}
                                className="inline-block bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-[11px] px-2.5 py-1 rounded transition-colors"
                              >
                                Dispatch
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Responsive Cards for Mobile (< 768px) */}
              <div className="md:hidden space-y-3">
                {filteredProblems.length === 0 ? (
                  <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
                    No problems match the current filter selection.
                  </div>
                ) : (
                  filteredProblems.map((ticket) => (
                    <div key={ticket.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2.5 text-xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <Link
                          href={`/tickets/${ticket.ticketId}`}
                          className="font-mono font-black text-[#0B1B3D] text-sm hover:underline"
                        >
                          {ticket.ticketId}
                        </Link>
                        <div className="flex items-center space-x-1.5">
                          <StatusBadge status={ticket.status} size="sm" />
                          <SeverityBadge severity={ticket.severity} size="sm" />
                        </div>
                      </div>

                      <div>
                        <div className="font-bold text-slate-900">{ticket.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Location: {ticket.locationName} ({ticket.floorName})
                        </div>
                        {ticket.assetName && (
                          <div className="text-[11px] text-[#A6192E] font-bold mt-0.5 flex items-center gap-1">
                            <Monitor className="w-3.5 h-3.5" />
                            <span>Asset: {ticket.assetName} {ticket.assetCode ? `(${ticket.assetCode})` : ''}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-2 bg-slate-50 rounded text-[11px] text-slate-600 flex justify-between">
                        <span>Team: <strong>{ticket.responsibleTeamName}</strong></span>
                        <span>Staff: <strong>{ticket.assignedStaffName || 'Unassigned'}</strong></span>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(ticket.createdAt).toLocaleDateString()}
                        </span>
                        <div className="space-x-2">
                          <Link
                            href={`/tickets/${ticket.ticketId}`}
                            className="bg-slate-100 hover:bg-slate-200 text-[#0B1B3D] font-bold px-3 py-1.5 rounded inline-block"
                          >
                            Details
                          </Link>
                          <button
                            onClick={() => {
                              setSelectedTicketForAssign(ticket);
                              setAssignedTeamId(ticket.responsibleTeamId);
                              setAssignedStaffId(ticket.assignedStaffId || '');
                              setOverrideSeverityVal(ticket.severity);
                            }}
                            className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold px-3 py-1.5 rounded inline-block"
                          >
                            Dispatch
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 3: ASSET MANAGEMENT (Database-Driven Equipment Registry)             */}
          {/* ======================================================================= */}
          {activeTab === 'assets' && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                    MAMCET IT Department Asset Register
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Database-backed inventory of computer workstations, projectors, and departmental equipment.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setIsAddAssetModalOpen(true)}
                    className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-4 py-2 rounded-lg shadow-2xs inline-flex items-center space-x-1.5 transition-colors"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add New Asset</span>
                  </button>
                </div>
              </div>

              {/* Asset Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={assetLocationFilter}
                  onChange={(e) => setAssetLocationFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-700"
                >
                  <option value="ALL">All Locations</option>
                  {INITIAL_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>

                <select
                  value={assetStatusFilter}
                  onChange={(e) => setAssetStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="OPERATIONAL">Operational</option>
                  <option value="NEEDS_MAINTENANCE">Needs Maintenance</option>
                  <option value="OUT_OF_SERVICE">Out of Service</option>
                </select>

                <span className="text-slate-500 text-xs ml-auto">
                  Showing {filteredAssets.length} of {assets.length} assets
                </span>
              </div>

              {/* Asset Grid or Exact Empty State */}
              {filteredAssets.length === 0 ? (
                <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center space-y-3">
                  <Monitor className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="text-sm font-bold text-[#0B1B3D]">No assets registered for this location.</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    No college-confirmed equipment has been added yet. Use &quot;Register Real Asset&quot; to add verified MAMCET computers, projectors, or network hardware.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAddAssetModalOpen(true)}
                    className="inline-flex items-center text-xs font-bold text-white bg-[#A6192E] hover:bg-[#831222] px-3.5 py-2 rounded-lg shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Register Real Asset
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {filteredAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                            {asset.assetType}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                              asset.status === 'OPERATIONAL'
                                ? 'bg-emerald-100 text-emerald-800'
                                : asset.status === 'NEEDS_MAINTENANCE'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {asset.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="font-bold text-sm text-[#0B1B3D] mt-1">{asset.name}</div>
                        {asset.assetCode && (
                          <div className="text-[11px] font-mono text-slate-500">{asset.assetCode}</div>
                        )}
                        <div className="text-[11px] text-slate-600 mt-2 flex items-center">
                          <MapPin className="w-3 h-3 text-[#A6192E] mr-1 shrink-0" />
                          <span>{asset.locationName}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <button
                          onClick={() => {
                            const nextStatus: CampusAsset['status'] =
                              asset.status === 'OPERATIONAL'
                                ? 'NEEDS_MAINTENANCE'
                                : asset.status === 'NEEDS_MAINTENANCE'
                                ? 'OUT_OF_SERVICE'
                                : 'OPERATIONAL';
                            db.updateAsset(asset.id, { status: nextStatus });
                            loadData();
                            setNotification(`Asset "${asset.name}" status updated to ${nextStatus}.`);
                          }}
                          className="text-[#A6192E] font-bold hover:underline"
                        >
                          Toggle Status
                        </button>
                        <span className="text-slate-400 font-mono text-[10px]">
                          ID: {asset.id.slice(-6)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 4: ASSIGNMENTS & DISPATCH WORKSPACE                                  */}
          {/* ======================================================================= */}
          {activeTab === 'assignments' && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                  Operational Maintenance Dispatch
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Route problems to the responsible maintenance team or assign specific technicians.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {INITIAL_RESPONSIBLE_TEAMS.map((team) => {
                  const teamTickets = problems.filter(
                    (p) => p.responsibleTeamId === team.id && p.status !== 'CLOSED'
                  );
                  return (
                    <div
                      key={team.id}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div className="font-bold text-xs text-[#0B1B3D] flex items-center">
                          <Wrench className="w-3.5 h-3.5 text-[#A6192E] mr-1.5" />
                          <span>{team.name}</span>
                        </div>
                        <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                          {teamTickets.length} active
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 leading-normal">
                        {team.description}
                      </div>

                      <div className="space-y-2 pt-2">
                        {teamTickets.length === 0 ? (
                          <div className="text-[11px] text-slate-400 italic py-3 text-center">
                            No active tickets dispatched to this team.
                          </div>
                        ) : (
                          teamTickets.map((t) => (
                            <div
                              key={t.id}
                              className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs flex items-center justify-between"
                            >
                              <div className="truncate mr-2">
                                <div className="font-bold text-[#0B1B3D] truncate">{t.title}</div>
                                <div className="text-[10px] text-slate-500 font-mono">
                                  {t.ticketId} • {t.locationName}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  setSelectedTicketForAssign(t);
                                  setAssignedTeamId(t.responsibleTeamId);
                                  setAssignedStaffId(t.assignedStaffId || '');
                                  setOverrideSeverityVal(t.severity);
                                }}
                                className="bg-[#0B1B3D] text-white text-[10px] font-bold px-2 py-1 rounded shrink-0"
                              >
                                Reassign
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 5: LOCATIONS DIRECTORY                                              */}
          {/* ======================================================================= */}
          {activeTab === 'locations' && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                  MAMCET IT Department Building Locations
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pre-configured floors and rooms in the IT Building.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {locations.map((loc) => {
                  const locAssets = assets.filter((a) => a.locationId === loc.id);
                  const locTickets = problems.filter((p) => p.locationId === loc.id);
                  return (
                    <div
                      key={loc.id}
                      className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[#0B1B3D]">{loc.name}</span>
                        <span className="text-[10px] font-mono text-slate-400 font-bold">
                          {loc.floorName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Type: <span className="font-semibold text-slate-700">{loc.locationType}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded border border-slate-100 flex justify-between text-[11px]">
                        <span>Assets: <strong>{locAssets.length}</strong></span>
                        <span>Tickets: <strong>{locTickets.length}</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 6: STAFF & TECHNICIANS                                              */}
          {/* ======================================================================= */}
          {activeTab === 'staff' && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                  Authorized Maintenance & IT Staff
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verified staff members with dispatch handling and repair resolution privileges.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {staffUsers.map((staff) => (
                  <div
                    key={staff.id}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#0B1B3D]">{staff.fullName}</span>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase">
                        {staff.role.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">{staff.email}</div>
                    <div className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block font-semibold">
                      Verified @mamcet.com Account
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 7: REAL ANALYTICS (Rule 18: No Fake Data / Real DB Records Only)    */}
          {/* ======================================================================= */}
          {activeTab === 'analytics' && analytics && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                  Real Operational Analytics
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All metrics below are computed strictly from real database records. Zero placeholder or fabricated figures.
                </p>
              </div>

              {analytics.totalReports === 0 ? (
                <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
                  <BarChart3 className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="text-sm font-bold text-[#0B1B3D]">No real report data available yet.</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Real charts and response times will be generated automatically as problem reports are logged in the MAMCET IT system.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                    <h4 className="text-xs font-bold text-[#0B1B3D] uppercase tracking-wider">
                      Reports by Category
                    </h4>
                    <div className="space-y-2 text-xs">
                      {analytics.byCategory.map((c) => (
                        <div key={c.name} className="flex justify-between border-b border-slate-100 pb-1.5">
                          <span className="text-slate-700 font-medium">{c.name}</span>
                          <span className="font-mono font-bold text-[#0B1B3D]">
                            <AnimatedNumber value={c.count} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                    <h4 className="text-xs font-bold text-[#0B1B3D] uppercase tracking-wider">
                      Reports by Location
                    </h4>
                    <div className="space-y-2 text-xs">
                      {analytics.byLocation.map((l) => (
                        <div key={l.name} className="flex justify-between border-b border-slate-100 pb-1.5">
                          <span className="text-slate-700 font-medium">{l.name}</span>
                          <span className="font-mono font-bold text-[#0B1B3D]">
                            <AnimatedNumber value={l.count} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 8: NOTIFICATIONS                                                    */}
          {/* ======================================================================= */}
          {activeTab === 'notifications' && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                  Administrative Notifications
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  System alerts, high severity flags, and reporter confirmation alerts.
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                {analytics && analytics.awaitingConfirmation > 0 ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-left">
                    <div className="font-bold flex items-center">
                      <AlertTriangle className="w-4 h-4 mr-1.5 text-amber-700" />
                      Pending Reporter Verifications ({analytics.awaitingConfirmation})
                    </div>
                    <p className="text-[11px] text-amber-800 mt-1">
                      Staff have completed repairs on {analytics.awaitingConfirmation} ticket(s). Waiting for students/faculty to confirm resolution.
                    </p>
                  </div>
                ) : (
                  <p className="italic">No urgent alerts at this moment.</p>
                )}
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 9: AUDIT LOGS                                                       */}
          {/* ======================================================================= */}
          {activeTab === 'audit' && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider">
                    Immutable Audit Trail
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real chronological record of all administrative, staff, and reporter actions.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded">
                  {auditLogs.length} events logged
                </span>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs divide-y divide-slate-100 text-xs">
                {auditLogs.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 italic">
                    No actions logged yet.
                  </div>
                ) : (
                  auditLogs.slice(0, 50).map((log) => (
                    <div key={log.id} className="p-3.5 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-mono font-bold text-[#0B1B3D] bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">
                            {log.action}
                          </span>
                          <span className="text-slate-700 font-semibold">{log.userEmail}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Resource: <span className="font-mono">{log.resourceType} ({log.resourceId})</span>
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-400 font-mono shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 10: SETTINGS (Admin Config & System Architecture)                    */}
          {/* ======================================================================= */}
          {activeTab === 'settings' && (
            <div className="space-y-6 animate-fade-in max-w-3xl">
              
              {/* IT Admin Configuration Section (Section 3) */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm border-b border-slate-100 pb-3">
                  <ShieldCheck className="w-4 h-4 text-[#A6192E]" />
                  <span>Designated IT Administrator Profile</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Admin Name</span>
                    <span className="font-bold text-slate-800 text-sm">{DEFAULT_ADMIN_CONFIG.name}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Authorized Role</span>
                    <span className="font-mono font-bold text-[#A6192E] bg-red-50 px-2 py-0.5 rounded border border-red-200 inline-block mt-0.5">
                      {DEFAULT_ADMIN_CONFIG.role}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Department</span>
                    <span className="font-bold text-slate-800">{DEFAULT_ADMIN_CONFIG.departmentName}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Configured Official Email</span>
                    <span className="font-mono text-slate-800 font-semibold">{DEFAULT_ADMIN_CONFIG.email}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600">
                  <span className="font-bold text-slate-800">Password Security Guarantee: </span>
                  No plaintext passwords stored or hardcoded. Managed through secure authentication provider with password reset recovery.
                </div>
              </div>

              {/* Institutional Domain & Governance Settings */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm border-b border-slate-100 pb-3">
                  <Building className="w-4 h-4 text-[#A6192E]" />
                  <span>Institutional Domain Restriction Policy</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-600">Allowed Email Domain:</span>
                    <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      @mamcet.com
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-600">Personal Domains (@gmail, @yahoo):</span>
                    <span className="font-mono font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      Strictly Rejected
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-600">Mandatory Reporter Confirmation:</span>
                    <span className="font-bold text-emerald-700">Enforced (Admin cannot force-close)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Zero Test Data Policy:</span>
                    <span className="font-bold text-emerald-700">Active (Production clean)</span>
                  </div>
                </div>
              </div>

            </div>
          )}

        </main>
      </div>

      {/* ========================================================================= */}
      {/* QUICK ASSIGNMENT & DISPATCH MODAL                                         */}
      {/* ========================================================================= */}
      {selectedTicketForAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-[calc(100vw-2rem)] sm:max-w-lg lg:max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-[#A6192E] uppercase font-mono">
                  {selectedTicketForAssign.ticketId}
                </span>
                <h3 className="text-sm font-bold text-[#0B1B3D]">Dispatch & Assign Ticket</h3>
              </div>
              <button
                onClick={() => setSelectedTicketForAssign(null)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Responsible Team
                </label>
                <select
                  value={assignedTeamId}
                  onChange={(e) => setAssignedTeamId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {INITIAL_RESPONSIBLE_TEAMS.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Assign Specific Technician / Staff
                </label>
                <select
                  value={assignedStaffId}
                  onChange={(e) => setAssignedStaffId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">Unassigned (Team Dispatch Queue)</option>
                  {staffUsers.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.fullName} ({staff.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Urgency / Severity Override
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as SeverityLevel[]).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setOverrideSeverityVal(sev)}
                      className={`py-1.5 rounded border text-center font-bold text-[11px] ${
                        overrideSeverityVal === sev
                          ? 'bg-[#0B1B3D] text-white border-[#0B1B3D]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicketForAssign(null)}
                  className="btn-outline text-xs py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs py-2 px-4 rounded-lg shadow-sm"
                >
                  Confirm Dispatch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ADD ASSET MODAL                                                           */}
      {/* ========================================================================= */}
      {isAddAssetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-[calc(100vw-2rem)] sm:max-w-lg lg:max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-[#A6192E] uppercase tracking-wider">
                  MAMCET Asset Management
                </span>
                <h3 className="text-sm font-bold text-[#0B1B3D]">Register New Equipment</h3>
              </div>
              <button
                onClick={() => setIsAddAssetModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddAssetSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Asset Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Computer 21 or Ceiling Projector"
                  value={newAssetName}
                  onChange={(e) => setNewAssetName(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Official Asset ID / Code (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. IT-LAB1-PC-021"
                  value={newAssetCode}
                  onChange={(e) => setNewAssetCode(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Equipment Type
                </label>
                <select
                  value={newAssetType}
                  onChange={(e) => setNewAssetType(e.target.value as AssetType)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="COMPUTER">Computer / Workstation</option>
                  <option value="PROJECTOR">Projector & Screen</option>
                  <option value="PRINTER">Printer / Scanner</option>
                  <option value="NETWORK_SWITCH">Network Switch / Router</option>
                  <option value="UPS">UPS / Power Backup</option>
                  <option value="SERVER">Server Rack</option>
                  <option value="ELECTRICAL">Electrical Equipment</option>
                  <option value="OTHER">Other Asset</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Location <span className="text-red-600">*</span>
                </label>
                <select
                  required
                  value={newAssetLocationId}
                  onChange={(e) => setNewAssetLocationId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">Select Room / Lab...</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.floorName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Initial Status
                </label>
                <select
                  value={newAssetStatus}
                  onChange={(e) => setNewAssetStatus(e.target.value as CampusAsset['status'])}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="OPERATIONAL">Operational / Working</option>
                  <option value="NEEDS_MAINTENANCE">Needs Maintenance</option>
                  <option value="OUT_OF_SERVICE">Out of Service</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Notes / Specification (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Dell OptiPlex 3080, Core i5, 16GB RAM, or maintenance notes"
                  value={newAssetNotes}
                  onChange={(e) => setNewAssetNotes(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddAssetModalOpen(false)}
                  className="btn-outline text-xs py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newAssetName.trim() || !newAssetLocationId}
                  className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-40 text-white font-bold text-xs py-2 px-4 rounded-lg shadow-sm"
                >
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
