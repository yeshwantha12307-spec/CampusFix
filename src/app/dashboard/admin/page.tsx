// ==============================================================================
// CAMPUSFIX AI — IT DEPARTMENT ADMIN CONTROL CENTER
// Operational Command & Governance Console
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { db } from '@/lib/db';
import { getStoredUser } from '@/lib/auth';
import {
  AnalyticsMetrics,
  AuditLogItem,
  LocationItem,
  ProblemTicket,
  RoutingRule,
  SeverityLevel,
  TicketStatus,
  User,
} from '@/types';
import {
  INITIAL_CATEGORIES,
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_RESPONSIBLE_TEAMS,
  INSTITUTION,
} from '@/lib/constants';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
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
  MapPin,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';

export default function AdminControlCenterPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Active Tab: dashboard | problems | assignments | locations | rules | analytics | audit
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'problems' | 'assignments' | 'locations' | 'rules' | 'analytics' | 'audit'
  >('dashboard');

  // State
  const [problems, setProblems] = useState<ProblemTicket[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsMetrics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  // Filter States for Problems Table
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');

  // Quick Assignment Modal State
  const [selectedTicketForAssign, setSelectedTicketForAssign] = useState<ProblemTicket | null>(null);
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [assignedTeamId, setAssignedTeamId] = useState('');
  const [overrideSeverityVal, setOverrideSeverityVal] = useState<SeverityLevel>('MEDIUM');

  const loadData = () => {
    db.init();
    const user = getStoredUser();
    if (!user) {
      router.push('/login');
      return;
    }
    setCurrentUser(user);

    const prList = db.getProblems();
    setProblems(prList);
    setAnalytics(db.getAnalytics());
    setAuditLogs(db.getAuditLogs());
    setLocations(db.getLocations());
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

  // Handle Quick Assignment submission
  const handleAssignSubmit = (e: React.FormEvent) => {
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

    db.updateProblem(selectedTicketForAssign.id, updates, currentUser);
    setSelectedTicketForAssign(null);
    loadData();
    setNotification(`Ticket ${selectedTicketForAssign.ticketId} updated and assigned successfully.`);
  };

  // Filtered problems list
  const filteredProblems = problems.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (severityFilter !== 'ALL' && p.severity !== severityFilter) return false;
    if (locationFilter !== 'ALL' && p.locationName !== locationFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        p.ticketId.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.reporterName.toLowerCase().includes(q) ||
        p.locationName.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        
        {/* Top Control Header */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A6192E]"></span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                MAMCET Department of Information Technology
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
              Administrative Control Center
            </h1>
            <p className="text-xs text-slate-500 font-mono">
              Role: {currentUser?.role} • Logged in: {currentUser?.email}
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link href="/report" className="btn-primary text-xs flex items-center space-x-1.5">
              <span>+ Log Complaint</span>
            </Link>
            <Link href="/dashboard" className="btn-outline text-xs">
              Student / Faculty View
            </Link>
          </div>
        </div>

        {/* Global Alert Notification */}
        {notification && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{notification}</span>
            </div>
            <button onClick={() => setNotification(null)} className="text-slate-400 font-bold">
              ×
            </button>
          </div>
        )}

        {/* Operational Tab Navigation */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-white rounded-t-xl px-4 py-2 gap-1 text-xs font-bold text-slate-600">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'problems', label: 'All Problems', icon: FileText, count: problems.length },
            { id: 'assignments', label: 'Dispatch & Assignments', icon: UserCheck },
            { id: 'locations', label: 'IT Building Locations', icon: MapPin },
            { id: 'rules', label: 'Routing Engine Rules', icon: GitBranch },
            { id: 'analytics', label: 'Real Analytics', icon: BarChart3 },
            { id: 'audit', label: 'Audit Trail', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2 px-3.5 rounded-lg flex items-center space-x-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0B1B3D] text-white shadow-xs'
                    : 'hover:bg-slate-100 hover:text-slate-900 text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`ml-1 text-[10px] px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ======================================================================= */}
        {/* TAB 1: OPERATIONAL DASHBOARD                                           */}
        {/* ======================================================================= */}
        {activeTab === 'dashboard' && analytics && (
          <div className="space-y-6 animate-fade-in">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Total Logged Reports
                </div>
                <div className="text-2xl font-black text-[#0B1B3D] mt-1 font-mono">
                  {analytics.totalReports}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">IT Department Phase 1</div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Active Problems
                </div>
                <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                  {analytics.activeReports}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Requiring action or verification</div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-amber-300 bg-amber-50/40 shadow-2xs">
                <div className="text-[10px] font-bold text-amber-900 uppercase tracking-wider">
                  Awaiting Confirmation
                </div>
                <div className="text-2xl font-black text-amber-900 mt-1 font-mono">
                  {analytics.awaitingConfirmation}
                </div>
                <div className="text-[11px] text-amber-800 mt-1">Pending reporter physical check</div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-emerald-200 bg-emerald-50/40 shadow-2xs">
                <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                  Successfully Closed
                </div>
                <div className="text-2xl font-black text-emerald-800 mt-1 font-mono">
                  {analytics.successfullyClosed}
                </div>
                <div className="text-[11px] text-emerald-700 mt-1">
                  Confirmed satisfied by student/faculty
                </div>
              </div>
            </div>

            {/* Critical Hazards Queue & Confirmation Banner */}
            {analytics.criticalIssues > 0 && (
              <div className="p-4 bg-rose-50 border-2 border-rose-400 rounded-xl flex items-start space-x-3 text-xs text-rose-950">
                <Flame className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 animate-pulse" />
                <div className="flex-1">
                  <div className="font-bold text-sm text-rose-900">
                    High Urgency / Critical Hazards Detected ({analytics.criticalIssues})
                  </div>
                  <p className="text-rose-800 mt-0.5">
                    Critical reports (such as electrical hazards, staircase wobbles, or pipe seepage) require immediate dispatch.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveTab('problems');
                    setSeverityFilter('CRITICAL');
                  }}
                  className="bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs px-3 py-1.5 rounded transition-colors shrink-0"
                >
                  View Hazards
                </button>
              </div>
            )}

            {/* Quick Priority Review Queue */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-[#0B1B3D] text-sm uppercase tracking-wider flex items-center">
                  <Clock className="w-4 h-4 text-[#A6192E] mr-1.5" />
                  High-Priority Active Problems
                </h3>
                <button
                  onClick={() => setActiveTab('problems')}
                  className="text-xs text-[#0B1B3D] font-bold hover:underline"
                >
                  View All &rarr;
                </button>
              </div>

              <div className="space-y-3">
                {problems.filter((p) => p.status !== 'CLOSED').length === 0 ? (
                  <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                    <p className="font-semibold text-slate-600">No problems have been reported yet.</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      New maintenance reports submitted by MAMCET students or faculty will appear here.
                    </p>
                  </div>
                ) : (
                  problems
                    .filter((p) => p.status !== 'CLOSED')
                    .slice(0, 4)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-mono font-bold text-[#0B1B3D]">{p.ticketId}</span>
                            <StatusBadge status={p.status} size="sm" />
                            <SeverityBadge severity={p.severity} size="sm" />
                          </div>
                          <h4 className="font-bold text-slate-800">{p.title}</h4>
                          <div className="text-[11px] text-slate-500">
                            {p.locationName} • Responsible: <strong className="text-[#A6192E]">{p.responsibleTeamName}</strong>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0">
                          <button
                            onClick={() => {
                              setSelectedTicketForAssign(p);
                              setAssignedTeamId(p.responsibleTeamId);
                              setAssignedStaffId(p.assignedStaffId || '');
                              setOverrideSeverityVal(p.severity);
                            }}
                            className="bg-[#0B1B3D] hover:bg-[#162B57] text-white px-3 py-1.5 rounded font-semibold text-xs transition-colors"
                          >
                            Dispatch / Assign
                          </button>
                          <Link
                            href={`/tickets/${p.ticketId}`}
                            className="btn-outline text-xs px-3 py-1.5"
                          >
                            Details
                          </Link>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 2: ALL PROBLEMS TABLE (Operational Filter & Search)                */}
        {/* ======================================================================= */}
        {activeTab === 'problems' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4 animate-fade-in">
            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Search Query
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Ticket ID, keyword..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0B1B3D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Filter by Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0B1B3D]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="REPORTED">Reported</option>
                  <option value="UNDER_REVIEW">Under Review</option>
                  <option value="ASSIGNED">Assigned</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
                  <option value="REOPENED">Reopened</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Filter by Severity
                </label>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0B1B3D]"
                >
                  <option value="ALL">All Severities</option>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Filter by Location
                </label>
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0B1B3D]"
                >
                  <option value="ALL">All IT Locations</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name} ({loc.floorName})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Problems Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1B3D] text-white font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3 px-3">Ticket ID</th>
                    <th className="py-3 px-3">Location</th>
                    <th className="py-3 px-3">Category & Summary</th>
                    <th className="py-3 px-3">Severity</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Responsible Team</th>
                    <th className="py-3 px-3">Reporter</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredProblems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {problems.length === 0 ? 'No problems have been reported yet.' : 'No problems match the selected filters.'}
                      </td>
                    </tr>
                  ) : (
                    filteredProblems.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-[#0B1B3D]">
                          {p.ticketId}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{p.locationName}</div>
                          <div className="text-[10px] text-slate-400">{p.floorName}</div>
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <div className="font-bold text-slate-900 truncate">{p.title}</div>
                          <div className="text-[11px] text-slate-500">{p.categoryName}</div>
                        </td>
                        <td className="py-3 px-3">
                          <SeverityBadge severity={p.severity} size="sm" />
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={p.status} size="sm" />
                        </td>
                        <td className="py-3 px-3 font-medium text-[#A6192E]">
                          {p.responsibleTeamName}
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-slate-800 font-medium">{p.reporterName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {p.reporterRole}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => {
                              setSelectedTicketForAssign(p);
                              setAssignedTeamId(p.responsibleTeamId);
                              setAssignedStaffId(p.assignedStaffId || '');
                              setOverrideSeverityVal(p.severity);
                            }}
                            className="bg-slate-100 hover:bg-slate-200 text-[#0B1B3D] px-2.5 py-1 rounded font-semibold text-xs transition-colors"
                          >
                            Assign
                          </button>
                          <Link
                            href={`/tickets/${p.ticketId}`}
                            className="bg-[#0B1B3D] hover:bg-[#162B57] text-white px-2.5 py-1 rounded font-semibold text-xs transition-colors"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 3: ASSIGNMENTS & DISPATCH                                          */}
        {/* ======================================================================= */}
        {activeTab === 'assignments' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6 animate-fade-in">
            <div>
              <h3 className="text-base font-bold text-[#0B1B3D]">
                Problem Routing & Staff Dispatch Management
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Assign technician staff or re-route tickets to maintenance teams based on campus rules.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {problems.filter((p) => p.status !== 'CLOSED').length === 0 ? (
                <div className="col-span-2 py-12 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="font-semibold text-slate-600">No problems have been reported yet.</p>
                  <p className="text-[11px] text-slate-400 mt-1">Active tickets requiring staff dispatch will appear here.</p>
                </div>
              ) : (
                problems
                  .filter((p) => p.status !== 'CLOSED')
                  .map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#0B1B3D]">{p.ticketId}</span>
                      <StatusBadge status={p.status} size="sm" />
                    </div>
                    <div className="font-bold text-slate-800">{p.title}</div>
                    <div className="text-slate-500">
                      Location: <strong className="text-slate-700">{p.locationName}</strong>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded border border-slate-200 text-[11px] space-y-1">
                      <div>
                        Assigned Team: <strong className="text-[#A6192E]">{p.responsibleTeamName}</strong>
                      </div>
                      <div>
                        Assigned Staff:{' '}
                        <strong className="text-slate-700">
                          {p.assignedStaffName || 'Unassigned (General Queue)'}
                        </strong>
                      </div>
                    </div>
                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => {
                          setSelectedTicketForAssign(p);
                          setAssignedTeamId(p.responsibleTeamId);
                          setAssignedStaffId(p.assignedStaffId || '');
                          setOverrideSeverityVal(p.severity);
                        }}
                        className="bg-[#0B1B3D] hover:bg-[#162B57] text-white px-3 py-1.5 rounded font-bold text-xs"
                      >
                        Modify Assignment
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 4: IT BUILDING LOCATIONS HIERARCHY (Section 11)                     */}
        {/* ======================================================================= */}
        {activeTab === 'locations' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0B1B3D]">
                  MAMCET IT Block Building Directory (Phase 1)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Database-driven hierarchy: College &rarr; Building &rarr; Floor &rarr; Area &rarr; Location.
                </p>
              </div>
              <span className="text-xs bg-slate-100 text-slate-700 font-mono px-2 py-1 rounded border border-slate-200">
                Total Locations: {locations.length}
              </span>
            </div>

            <div className="space-y-6">
              {INITIAL_FLOORS.map((floor) => {
                const floorLocs = locations.filter((l) => l.floorNumber === floor.floorNumber);
                return (
                  <div key={floor.id} className="space-y-3">
                    <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-1">
                      <Building className="w-4 h-4 text-[#A6192E]" />
                      <span>{floor.name} (IT Block)</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {floorLocs.map((loc) => (
                        <div
                          key={loc.id}
                          className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs space-y-1"
                        >
                          <div className="font-bold text-[#0B1B3D] text-sm">{loc.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Type: {loc.locationType}
                          </div>
                          <div className="text-[10px] text-emerald-700 font-medium">
                            ✓ Active in CampusFix Pilot
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 5: ROUTING RULES (Problem Dept != Responsible Dept)                 */}
        {/* ======================================================================= */}
        {activeTab === 'rules' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6 animate-fade-in">
            <div>
              <h3 className="text-base font-bold text-[#0B1B3D]">
                Configured Triage & Team Routing Engine Rules
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Core Principle: <strong>Problem Department ≠ Responsible Department</strong>. E.g., Water leakage in IT Lab routes to Maintenance & Plumbing.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1B3D] text-white font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Rule Name</th>
                    <th className="py-2.5 px-3">Location Scope</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Routed Responsible Team</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {routingRules.map((rule) => {
                    const team = INITIAL_RESPONSIBLE_TEAMS.find((t) => t.id === rule.responsibleTeamId);
                    const category = INITIAL_CATEGORIES.find((c) => c.id === rule.categoryId);
                    return (
                      <tr key={rule.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{rule.name}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {rule.locationType || 'ANY LOCATION'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{category?.name || 'ANY'}</td>
                        <td className="py-2.5 px-3 font-bold text-[#A6192E]">{team?.name}</td>
                        <td className="py-2.5 px-3 font-mono">{rule.priority}</td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Active
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 6: REAL DATABASE ANALYTICS (No Fabricated Stats)                     */}
        {/* ======================================================================= */}
        {activeTab === 'analytics' && analytics && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
              <div>
                <h3 className="text-base font-bold text-[#0B1B3D]">
                  Operational Analytics (Computed from Live Database Records)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Calculated dynamically from recorded MAMCET tickets. No fabricated or stock metrics.
                </p>
              </div>

              {analytics.totalReports === 0 ? (
                <div className="py-16 text-center text-slate-500 space-y-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <BarChart3 className="w-10 h-10 mx-auto text-slate-300" />
                  <div className="text-base font-bold text-slate-700">No reports yet.</div>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Analytics, resolution times, and department performance metrics will automatically populate once real problem reports are submitted.
                  </p>
                </div>
              ) : (
                <>
                  {/* Key Metrics Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-400 font-bold uppercase text-[10px]">
                        Reporter Confirmation Rate
                      </div>
                      <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">
                        {analytics.reporterConfirmationRate}%
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">Verified satisfaction metric</div>
                    </div>

                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-400 font-bold uppercase text-[10px]">
                        Average Resolution Time
                      </div>
                      <div className="text-2xl font-black text-[#0B1B3D] mt-1 font-mono">
                        {analytics.avgResolutionHours} hrs
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">From report to staff resolution</div>
                    </div>

                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-400 font-bold uppercase text-[10px]">
                        Reopened by Reporter
                      </div>
                      <div className="text-2xl font-black text-rose-700 mt-1 font-mono">
                        {analytics.reopenedCount}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">Marked Still Not Resolved</div>
                    </div>

                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-400 font-bold uppercase text-[10px]">
                        Critical Issues Handled
                      </div>
                      <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                        {analytics.criticalIssues}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">High-risk electrical/civil</div>
                    </div>
                  </div>

                  {/* Breakdown Distributions */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                    {/* By Category */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Problems by Category
                      </h4>
                      <div className="space-y-2">
                        {analytics.byCategory.map((item) => (
                          <div key={item.name} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-700">{item.name}</span>
                              <span className="font-mono font-bold text-slate-800">{item.count}</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="bg-[#A6192E] h-2 rounded-full"
                                style={{
                                  width: `${(item.count / (analytics.totalReports || 1)) * 100}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* By Location */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Problems by Location
                      </h4>
                      <div className="space-y-2">
                        {analytics.byLocation.map((item) => (
                          <div key={item.name} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-700">{item.name}</span>
                              <span className="font-mono font-bold text-slate-800">{item.count}</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="bg-[#0B1B3D] h-2 rounded-full"
                                style={{
                                  width: `${(item.count / (analytics.totalReports || 1)) * 100}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 7: AUDIT LOGS (Security & Governance Trail)                         */}
        {/* ======================================================================= */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 animate-fade-in">
            <div>
              <h3 className="text-base font-bold text-[#0B1B3D]">
                Institutional Audit Logs & Security Trail
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Immutable security logs capturing user actions, problem creation, status transitions, and confirmations.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1B3D] text-white font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">User Email</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Resource Target</th>
                    <th className="py-2.5 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400 font-sans">
                        No audit logs registered yet. Actions taken will appear here.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 px-3 text-[#0B1B3D] font-semibold">{log.userEmail}</td>
                        <td className="py-2.5 px-3">
                          <span className="bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded font-bold">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{log.resourceId || log.resourceType}</td>
                        <td className="py-2.5 px-3 text-slate-500 truncate max-w-xs font-sans text-xs">
                          {JSON.stringify(log.details || {})}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* QUICK ASSIGNMENT MODAL                                                 */}
        {/* ======================================================================= */}
        {selectedTicketForAssign && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-300 max-w-lg w-full p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Administrative Assignment
                  </span>
                  <h3 className="text-base font-bold text-[#0B1B3D]">
                    {selectedTicketForAssign.ticketId} — {selectedTicketForAssign.title}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedTicketForAssign(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold text-lg"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Responsible Maintenance / Support Team
                  </label>
                  <select
                    value={assignedTeamId}
                    onChange={(e) => setAssignedTeamId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  >
                    {INITIAL_RESPONSIBLE_TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Assign Specific Staff / Technician
                  </label>
                  <select
                    value={assignedStaffId}
                    onChange={(e) => setAssignedStaffId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  >
                    <option value="">-- General Team Queue (Unassigned) --</option>
                    {staffUsers.length === 0 ? (
                      <option disabled value="">No staff accounts registered yet</option>
                    ) : (
                      staffUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.role.replace('_', ' ')})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Administrative Severity Override
                  </label>
                  <select
                    value={overrideSeverityVal}
                    onChange={(e) => setOverrideSeverityVal(e.target.value as SeverityLevel)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>

                <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setSelectedTicketForAssign(null)}
                    className="btn-outline text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-5 py-2.5 rounded-lg transition-colors"
                  >
                    Save & Dispatch Assignment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  );
}
