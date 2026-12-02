import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Inbox,
  ArrowRight,
  TrendingUp,
  Building2,
  Users,
  Sparkles,
  ExternalLink,
  Flame,
  FileSpreadsheet,
  ShieldCheck,
  Radio,
  BarChart3,
  Layers,
  MapPin,
  Sliders,
  Settings,
  Edit2,
  Save,
  Check,
  ArrowRightLeft,
  GitBranch,
  Recycle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge, DemoDataBadge } from '../components/complaints/StatusBadge';
import {
  CategoryBarChart,
  StatusPieChart,
  WeeklyTrendChart,
  ResolutionTimeChart,
} from '../components/analytics/Charts';
import { CampusProblemMap } from '../components/analytics/CampusProblemMap';
import { DeclareIncidentModal } from '../components/admin/DeclareIncidentModal';
import { ReportsExportModal } from '../components/admin/ReportsExportModal';
import { AuditLogViewer } from '../components/admin/AuditLogViewer';
import { RoutingRulesManager } from '../components/admin/RoutingRulesManager';
import { ReassignmentApprovalsCard } from '../components/admin/ReassignmentApprovalsCard';
import { CrossDepartmentAnalytics } from '../components/admin/CrossDepartmentAnalytics';
import { timeAgo, getCategoryBadge, formatDate } from '../utils/formatters';
import { Priority, SLARule } from '../types';
import { DEPARTMENTS_LIST, CAMPUS_BUILDINGS } from '../data/mockData';

interface AdminDashboardProps {
  onNavigate: (view: string, complaintId?: string) => void;
  initialTab?: 'overview' | 'routing' | 'map' | 'incidents' | 'audit' | 'config';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate, initialTab }) => {
  const {
    complaints,
    incidents,
    auditLogs,
    activeRole,
    slaRules,
    updateSlaRule,
    currentTenant,
    reassignmentRequests,
    collegeUsers,
    supabaseRefs,
    updateUserRole,
    isDataLoading,
    dataError,
  } = useApp();
  const { isSupabaseMode, canonicalRole } = useAuth();
  const [roleUpdateStatus, setRoleUpdateStatus] = useState<string | null>(null);
  const [roleUpdateError, setRoleUpdateError] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'overview' | 'routing' | 'map' | 'incidents' | 'audit' | 'config'
  >(initialTab || 'overview');
  const [routingSubTab, setRoutingSubTab] = useState<'rules' | 'approvals' | 'analytics'>('rules');
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [incidentDefaultBlock, setIncidentDefaultBlock] = useState<string | undefined>(undefined);
  const [showReportsModal, setShowReportsModal] = useState(false);

  // SLA Rules Configuration State
  const [editingSlaPriority, setEditingSlaPriority] = useState<Priority | null>(null);
  const [editMaxHours, setEditMaxHours] = useState<number>(2);
  const [editWarnHours, setEditWarnHours] = useState<number>(1);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>('');

  // Operational KPIs (Section 19 Requirements)
  const totalActive = complaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length;
  const criticalCount = complaints.filter(
    (c) => c.priority === 'Critical' && c.status !== 'Resolved'
  ).length;
  const pendingAssignment = complaints.filter(
    (c) => (c.status === 'Submitted' || c.status === 'Assigned' || c.status === 'Open') && !c.assignedTo?.staffName
  ).length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress' || c.status === 'Accepted').length;

  const slaBreachedCount = complaints.filter((c) => {
    if (c.status === 'Resolved') return false;
    if (!c.sla?.deadline) return false;
    return new Date().getTime() > new Date(c.sla.deadline).getTime();
  }).length;

  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;

  // Dynamically calculate average resolution time from actual database records
  const avgFixTime = useMemo(() => {
    const resolvedComplaints = complaints.filter(
      (c) => (c.status === 'Resolved' || c.status === 'Work Completed') && (c.resolvedAt || c.resolved_at || c.completedAt)
    );
    if (resolvedComplaints.length === 0) return '0h';

    const totalHours = resolvedComplaints.reduce((acc, c) => {
      const created = new Date(c.createdAt || c.created_at || Date.now()).getTime();
      const resolved = new Date(c.resolvedAt || c.resolved_at || c.completedAt || c.updatedAt || Date.now()).getTime();
      return acc + Math.max(0, (resolved - created) / (1000 * 60 * 60));
    }, 0);

    const avg = totalHours / resolvedComplaints.length;
    return avg < 1 ? `${Math.round(avg * 60)}m` : `${avg.toFixed(1)}h`;
  }, [complaints]);

  // Live Demo vs Database Data breakdown
  const liveDemoCount = complaints.filter((c) => c.isLiveDemo).length;

  // Problem Hotspots Detection (Section 22)
  const locationCounts = complaints.reduce((acc, c) => {
    if (c.status === 'Resolved') return acc;
    const key = `${c.location.building} • ${c.location.room}`;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const hotspots = Object.entries(locationCounts)
    .filter(([_, count]) => count >= 2)
    .map(([location, count]) => ({ location, count }));

  // Total affected students
  const totalAffectedStudents = complaints
    .filter((c) => c.status !== 'Resolved')
    .reduce((sum, c) => sum + (c.affectedStudentsCount || 1), 0);

  const criticalIssues = complaints.filter(
    (c) => c.priority === 'Critical' && c.status !== 'Resolved'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {dataError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {dataError}
        </div>
      )}
      {isSupabaseMode && isDataLoading && (
        <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold">
          Loading campus governance telemetry from Supabase...
        </div>
      )}
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black text-blue-700 mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Campus Governance Center • {currentTenant.name}</span>
            <span className="text-slate-300">•</span>
            <span className="font-mono text-slate-500">{currentTenant.shortName}</span>
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Campus Operations &amp; Governance Center
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
              {activeRole === 'superadmin' ? 'Super Admin' : 'Admin Suite'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Infrastructure oversight, SLA compliance tracking, campus problem mapping, and incident coordination.
          </p>
        </div>

        {/* Global Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowReportsModal(true)}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Reports (CSV)</span>
          </button>

          <button
            onClick={() => {
              setIncidentDefaultBlock(undefined);
              setShowIncidentModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-500/20 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Flame className="w-4 h-4" />
            <span>Declare Incident</span>
          </button>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
          {
            id: 'routing',
            label: 'Cross-Department Routing',
            icon: ArrowRightLeft,
            badge: reassignmentRequests.filter((r) => r.status === 'Pending' || r.status === 'Pending Approval').length || undefined,
          },
          { id: 'map', label: 'Campus Problem Map', icon: MapPin },
          { id: 'incidents', label: `Campus Incidents (${incidents.length})`, icon: Flame },
          { id: 'audit', label: `Accountability Audit Trail (${auditLogs.length})`, icon: ShieldCheck },
          { id: 'config', label: 'Master Configuration & SLA', icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-amber-400 text-slate-950">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* VIEW 1: EXECUTIVE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Top Operational KPIs (Section 19 Specs) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Total Active */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Total Active
              </span>
              <span className="text-2xl font-extrabold text-slate-900 font-mono mt-1 block">
                {totalActive}
              </span>
              <span className="text-[10px] text-slate-500">Unresolved faults</span>
            </div>

            {/* Critical Issues */}
            <div className="p-3.5 rounded-2xl bg-white border border-red-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 block">
                Critical
              </span>
              <span className="text-2xl font-extrabold text-red-700 font-mono mt-1 block">
                {criticalCount}
              </span>
              <span className="text-[10px] text-red-500">Hazard response</span>
            </div>

            {/* Pending Assignment */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 block">
                Unassigned
              </span>
              <span className="text-2xl font-extrabold text-sky-700 font-mono mt-1 block">
                {pendingAssignment}
              </span>
              <span className="text-[10px] text-slate-500">Awaiting dispatch</span>
            </div>

            {/* In Progress */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
                In Progress
              </span>
              <span className="text-2xl font-extrabold text-amber-600 font-mono mt-1 block">
                {inProgressCount}
              </span>
              <span className="text-[10px] text-slate-500">Active technician</span>
            </div>

            {/* SLA Breached */}
            <div className="p-3.5 rounded-2xl bg-white border border-rose-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                SLA Breached
              </span>
              <span className="text-2xl font-extrabold text-rose-700 font-mono mt-1 block">
                {slaBreachedCount}
              </span>
              <span className="text-[10px] text-rose-500">Target overdue</span>
            </div>

            {/* Resolved Today */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block">
                Resolved
              </span>
              <span className="text-2xl font-extrabold text-emerald-600 font-mono mt-1 block">
                {resolvedCount}
              </span>
              <span className="text-[10px] text-slate-500">Verified closed</span>
            </div>

            {/* Avg Resolution Time */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Avg Fix Time
              </span>
              <span className="text-2xl font-extrabold text-slate-800 font-mono mt-1 block">
                {avgFixTime}
              </span>
              <span className="text-[10px] text-emerald-600">
                {resolvedCount > 0 ? 'Within target' : 'No resolutions yet'}
              </span>
            </div>

            {/* Affected Students Counter */}
            <div className="p-3.5 rounded-2xl bg-white border border-blue-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">
                Affected Pop.
              </span>
              <span className="text-2xl font-extrabold text-blue-700 font-mono mt-1 block">
                {totalAffectedStudents}
              </span>
              <span className="text-[10px] text-slate-500">Students impacted</span>
            </div>
          </div>

          {/* Live Real-time Database Audit */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shadow-md">
            <div className="flex items-center gap-3">
              <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500 text-white flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                REAL-TIME DATABASE
              </span>
              <span className="text-slate-300">
                Telemetry Scoped to <strong>{currentTenant.name}</strong>:
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-slate-400">Total Complaints in DB: </span>
                <span className="text-blue-400 font-black">{complaints.length}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-slate-400">Resolved / Verified: </span>
                <span className="text-emerald-300 font-bold">{resolvedCount}</span>
              </div>
            </div>
          </div>

          {/* E-Waste & Sustainability Intelligence Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 border border-emerald-500/30 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0 mt-0.5">
                <Recycle className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-900/60 px-2 py-0.5 rounded-full border border-emerald-500/40">
                    Green Campus ESG Module
                  </span>
                  <span className="text-xs font-bold text-slate-200">
                    AI E-Waste Prediction &amp; Circular Recycling Active
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  Predicting <strong>4.68 Tonnes</strong> of campus electronic hardware obsolescence across IT labs over next 12 months. <strong>78 units</strong> currently flagged at immediate End-of-Life (EOL).
                </p>
              </div>
            </div>

            <button
              onClick={() => onNavigate('ewaste-prediction')}
              className="self-start md:self-center px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <span>Open E-Waste Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Section 22: Problem Hotspots Detection Banner */}
          {hotspots.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex items-start gap-3 shadow-xs animate-in fade-in">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-900">
                    Campus Problem Hotspot Detected!
                  </h4>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900">
                    Proactive Investigation Recommended
                  </span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Repeated campus issues observed in the same physical zone:{' '}
                  {hotspots.map((h, i) => (
                    <span key={i} className="font-bold mr-2 inline-block">
                      &bull; {h.location} ({h.count} active reports)
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )}

          {/* Critical Hazard Alert Strip */}
          {criticalIssues.length > 0 && (
            <div className="p-5 rounded-3xl bg-red-50 border border-red-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold">
                    <ShieldAlert className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-red-950">
                      High Priority Hazard Alert ({criticalIssues.length} active emergency orders)
                    </h3>
                    <p className="text-xs text-red-700">
                      Safety, fire, or high-voltage risks flagged during complaint priority triage.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {criticalIssues.map((issue) => (
                  <div
                    key={issue.id}
                    onClick={() => onNavigate('complaint-detail', issue.id)}
                    className="p-3.5 rounded-2xl bg-white border border-red-200 hover:border-red-400 shadow-2xs transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono font-bold text-xs text-red-700">
                          #{issue.id} • {issue.category}
                        </span>
                        <PriorityBadge priority="Critical" size="sm" />
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-1 mb-1">
                        {issue.title}
                      </h4>
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {issue.aiRecommendation}
                      </p>
                    </div>

                    <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">
                        {issue.location.building} • {issue.location.room}
                      </span>
                      <span className="text-red-700 font-bold hover:underline">
                        Dispatch Squad →
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interactive Campus Map Embedded */}
          <CampusProblemMap
            complaints={complaints}
            onSelectComplaint={(id) => onNavigate('complaint-detail', id)}
            onDeclareIncidentForBlock={(block) => {
              setIncidentDefaultBlock(block);
              setShowIncidentModal(true);
            }}
          />

          {/* Recharts Analytics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CategoryBarChart complaints={complaints} />
            <StatusPieChart complaints={complaints} />
            <WeeklyTrendChart complaints={complaints} />
            <ResolutionTimeChart complaints={complaints} />
          </div>

          {/* Recent Complaints Queue Table */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Campus Complaint Intake Ledger
                </h3>
                <p className="text-xs text-slate-500">
                  Live feed of reported issues across all colleges and facilities
                </p>
              </div>
              <button
                onClick={() => onNavigate('admin-complaints')}
                className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View Full Filterable Table ({complaints.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Ticket</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Location</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.slice(0, 6).map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => onNavigate('complaint-detail', c.id)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="font-mono font-bold text-blue-600">
                            #{c.id}
                          </span>
                          <DemoDataBadge isLiveDemo={c.isLiveDemo} size="sm" />
                        </div>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 max-w-xs truncate group-hover:text-blue-600">
                        {c.title}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {c.location.building} • {c.location.room}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium">
                        {c.department}
                      </td>
                      <td className="py-3 px-3">
                        <PriorityBadge priority={c.priority} size="sm" />
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={c.status} size="sm" />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="text-blue-600 font-semibold group-hover:underline">
                          Review →
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Server-Side User Role & Team Governance (Supabase Admin RPC) */}
          {isSupabaseMode &&
            (canonicalRole === 'IT_ADMIN' || canonicalRole === 'SUPER_ADMIN') && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      College User Role &amp; Team Governance (Server-Enforced)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Roles and team assignments update `public.users` via the audited{' '}
                      <code className="font-mono text-slate-700">admin_update_user_account</code> RPC.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {collegeUsers.length} Registered Accounts
                  </span>
                </div>

                {roleUpdateError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                    {roleUpdateError}
                  </div>
                )}
                {roleUpdateStatus && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold">
                    {roleUpdateStatus}
                  </div>
                )}

                {collegeUsers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No college user accounts loaded yet or insufficient privileges.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-3">Name &amp; Email</th>
                          <th className="py-2.5 px-3">Role</th>
                          <th className="py-2.5 px-3">Responsible Team</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {collegeUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{u.full_name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                disabled={updatingUserId === u.id}
                                value={u.role.toUpperCase()}
                                onChange={async (e) => {
                                  setRoleUpdateError(null);
                                  setRoleUpdateStatus(null);
                                  setUpdatingUserId(u.id);
                                  try {
                                    await updateUserRole(
                                      u.id,
                                      e.target.value,
                                      u.department_id,
                                      u.responsible_team_id
                                    );
                                    setRoleUpdateStatus(
                                      `Updated ${u.full_name} role to ${e.target.value}.`
                                    );
                                  } catch (err) {
                                    setRoleUpdateError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to update user role.'
                                    );
                                  } finally {
                                    setUpdatingUserId(null);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
                              >
                                <option value="STUDENT">STUDENT</option>
                                <option value="RESPONSIBLE_STAFF">RESPONSIBLE_STAFF</option>
                                <option value="TECHNICIAN">TECHNICIAN</option>
                                <option value="COORDINATOR">COORDINATOR</option>
                                <option value="HOD">HOD</option>
                                <option value="IT_ADMIN">IT_ADMIN</option>
                                {canonicalRole === 'SUPER_ADMIN' && (
                                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                                )}
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                disabled={updatingUserId === u.id}
                                value={u.responsible_team_id || ''}
                                onChange={async (e) => {
                                  setRoleUpdateError(null);
                                  setRoleUpdateStatus(null);
                                  setUpdatingUserId(u.id);
                                  try {
                                    await updateUserRole(
                                      u.id,
                                      u.role.toUpperCase(),
                                      u.department_id,
                                      e.target.value || null
                                    );
                                    setRoleUpdateStatus(
                                      `Updated team assignment for ${u.full_name}.`
                                    );
                                  } catch (err) {
                                    setRoleUpdateError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to update responsible team.'
                                    );
                                  } finally {
                                    setUpdatingUserId(null);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
                              >
                                <option value="">Unassigned</option>
                                {(supabaseRefs?.responsibleTeams || []).map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
        </div>
      )}

      {/* VIEW 2: FULL CAMPUS PROBLEM MAP */}
      {activeTab === 'map' && (
        <CampusProblemMap
          complaints={complaints}
          onSelectComplaint={(id) => onNavigate('complaint-detail', id)}
          onDeclareIncidentForBlock={(block) => {
            setIncidentDefaultBlock(block);
            setShowIncidentModal(true);
          }}
        />
      )}

      {/* VIEW 3: CAMPUS-WIDE INCIDENTS (Section 22) */}
      {activeTab === 'incidents' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Active Campus Incidents
              </h2>
              <p className="text-xs text-slate-500">
                Broad outages, infrastructure failures, or safety notices affecting multiple rooms or buildings.
              </p>
            </div>
            <button
              onClick={() => {
                setIncidentDefaultBlock(undefined);
                setShowIncidentModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-500/20 cursor-pointer flex items-center gap-1.5"
            >
              <Flame className="w-4 h-4" />
              <span>Declare New Incident</span>
            </button>
          </div>

          <div className="space-y-4">
            {incidents.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-800">No Active Campus Incidents</h4>
                <p className="text-xs text-slate-500 mt-1">
                  All buildings are currently operating without declared multi-room outages.
                </p>
              </div>
            ) : (
              incidents.map((inc) => (
                <div
                  key={inc.id}
                  className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 text-xs">
                        #{inc.id}
                      </span>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                        {inc.status}
                      </span>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800">
                        {inc.severity} Severity
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Users className="w-4 h-4 text-blue-600" />
                      <strong className="text-slate-800">{inc.affectedCount} Affected Students</strong>
                      <span>• Declared {formatDate(inc.declaredAt)}</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 mb-1">
                      {inc.title} ({inc.block})
                    </h3>
                    <p className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      {inc.noticeMessage}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-500">
                      Declared by: <strong>{inc.declaredBy}</strong>
                    </span>
                    <span className="font-mono text-slate-600">
                      {inc.relatedTicketIds.length} Linked Complaints
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* VIEW 4: SYSTEM AUDIT TRAIL (Section 28) */}
      {activeTab === 'audit' && (
        <AuditLogViewer auditLogs={auditLogs} />
      )}

      {/* VIEW 5: MASTER CONFIGURATION & SLA RULES (Section 30) */}
      {activeTab === 'config' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-blue-600" />
                  Service Level Agreement (SLA) Matrix
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Resolution countdown limits, early warning thresholds, and multi-tier escalation targets.
                </p>
              </div>
              {saveSuccessMsg && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold animate-in fade-in">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{saveSuccessMsg}</span>
                </div>
              )}
            </div>

            {/* SLA Rules Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-3">Priority Level</th>
                    <th className="py-3 px-3">Max Resolution Target</th>
                    <th className="py-3 px-3">Warning Escalation (Threshold)</th>
                    <th className="py-3 px-3">Escalation Destination</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((p) => {
                    const rule = slaRules[p];
                    const isEditing = editingSlaPriority === p;

                    return (
                      <tr key={p} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <PriorityBadge priority={p} />
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900 font-mono">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={240}
                                value={editMaxHours}
                                onChange={(e) => setEditMaxHours(Number(e.target.value))}
                                className="w-16 px-2 py-1 border border-blue-400 rounded-lg text-xs font-mono font-bold"
                              />
                              <span className="text-slate-500">hours</span>
                            </div>
                          ) : (
                            <span>{rule.maxResolutionHours} hours</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 font-mono">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0.5}
                                step={0.5}
                                max={editMaxHours}
                                value={editWarnHours}
                                onChange={(e) => setEditWarnHours(Number(e.target.value))}
                                className="w-16 px-2 py-1 border border-blue-400 rounded-lg text-xs font-mono font-bold"
                              />
                              <span className="text-slate-500">hours</span>
                            </div>
                          ) : (
                            <span>At {rule.warnThresholdHours} hours remaining</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-700 capitalize">
                          <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                            {rule.autoEscalate ? 'Coordinator & Admin' : 'Staff Desk'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  updateSlaRule(p, editMaxHours, editWarnHours);
                                  setEditingSlaPriority(null);
                                  setSaveSuccessMsg(`Updated SLA for ${p} to ${editMaxHours}h`);
                                  setTimeout(() => setSaveSuccessMsg(''), 4000);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center gap-1 hover:bg-emerald-700 cursor-pointer shadow-xs"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                              <button
                                onClick={() => setEditingSlaPriority(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingSlaPriority(p);
                                setEditMaxHours(rule.maxResolutionHours);
                                setEditWarnHours(rule.warnThresholdHours);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors ml-auto"
                            >
                              <Edit2 className="w-3 h-3 text-slate-500" />
                              <span>Edit Target</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Grid: Campus Departments & Structured Locations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Configured Departments */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Operational Campus Departments ({DEPARTMENTS_LIST.length})
                </h4>
                <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                  Active Routing
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {DEPARTMENTS_LIST.map((dept, idx) => (
                  <div key={dept.name} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-800 block">{dept.name}</span>
                      <span className="text-[11px] text-slate-400">Head: {dept.head} • {dept.email}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      Online
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Campus Spatial Hierarchy */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  Configured Campus Buildings ({CAMPUS_BUILDINGS.length})
                </h4>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  QR &amp; GPS Anchored
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {CAMPUS_BUILDINGS.map((bldg) => (
                  <div key={bldg} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-800 block">{bldg}</span>
                      <span className="text-[11px] text-slate-400">Floors G to 4 • 24 Standard Rooms/Labs</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      QR Plaques Active
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Role-Based Permissions Matrix */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              Role-Based Access Control (RBAC) Verification Matrix
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider font-semibold">
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Report &amp; Camera</th>
                    <th className="py-2 px-3">View Queue</th>
                    <th className="py-2 px-3">Assign / Priority Override</th>
                    <th className="py-2 px-3">Evidence Work Orders</th>
                    <th className="py-2 px-3">Verify &amp; Rate Fix</th>
                    <th className="py-2 px-3">Governance &amp; Incidents</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">Student</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-slate-400">Own only</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">Faculty</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-blue-600 font-semibold">Dept + Own</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">Maintenance Staff</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-blue-600 font-semibold">Assigned Dept</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes (Before/After)</td>
                    <td className="py-2.5 px-3 text-slate-400">No (Student only)</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">Dept Coordinator</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-blue-600 font-semibold">Department Wide</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes (With Reason)</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-slate-400">Supervisory</td>
                    <td className="py-2.5 px-3 text-slate-400">No</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">Campus Admin</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-blue-600 font-semibold">Entire Campus</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Full Assignment</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Full Inspection</td>
                    <td className="py-2.5 px-3 text-slate-400">Supervisory</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes (Incidents &amp; CSV)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-indigo-700">Super Admin</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Yes</td>
                    <td className="py-2.5 px-3 text-blue-600 font-semibold">Entire Campus</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Unrestricted</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Unrestricted</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Unrestricted</td>
                    <td className="py-2.5 px-3 text-emerald-600 font-bold">Full Governance &amp; Config</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Server-Side User Role & Team Governance (Supabase Admin RPC) */}
          {isSupabaseMode &&
            (canonicalRole === 'IT_ADMIN' || canonicalRole === 'SUPER_ADMIN') && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      College User Role &amp; Team Governance (Server-Enforced)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Roles and team assignments update `public.users` via the audited{' '}
                      <code className="font-mono text-slate-700">admin_update_user_account</code> RPC.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {collegeUsers.length} Registered Accounts
                  </span>
                </div>

                {roleUpdateError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                    {roleUpdateError}
                  </div>
                )}
                {roleUpdateStatus && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold">
                    {roleUpdateStatus}
                  </div>
                )}

                {collegeUsers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No college user accounts loaded yet or insufficient privileges.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-3">Name &amp; Email</th>
                          <th className="py-2.5 px-3">Role</th>
                          <th className="py-2.5 px-3">Responsible Team</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {collegeUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{u.full_name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                disabled={updatingUserId === u.id}
                                value={u.role.toUpperCase()}
                                onChange={async (e) => {
                                  setRoleUpdateError(null);
                                  setRoleUpdateStatus(null);
                                  setUpdatingUserId(u.id);
                                  try {
                                    await updateUserRole(
                                      u.id,
                                      e.target.value,
                                      u.department_id,
                                      u.responsible_team_id
                                    );
                                    setRoleUpdateStatus(
                                      `Updated ${u.full_name} role to ${e.target.value}.`
                                    );
                                  } catch (err) {
                                    setRoleUpdateError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to update user role.'
                                    );
                                  } finally {
                                    setUpdatingUserId(null);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
                              >
                                <option value="STUDENT">STUDENT</option>
                                <option value="RESPONSIBLE_STAFF">RESPONSIBLE_STAFF</option>
                                <option value="TECHNICIAN">TECHNICIAN</option>
                                <option value="COORDINATOR">COORDINATOR</option>
                                <option value="HOD">HOD</option>
                                <option value="IT_ADMIN">IT_ADMIN</option>
                                {canonicalRole === 'SUPER_ADMIN' && (
                                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                                )}
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                disabled={updatingUserId === u.id}
                                value={u.responsible_team_id || ''}
                                onChange={async (e) => {
                                  setRoleUpdateError(null);
                                  setRoleUpdateStatus(null);
                                  setUpdatingUserId(u.id);
                                  try {
                                    await updateUserRole(
                                      u.id,
                                      u.role.toUpperCase(),
                                      u.department_id,
                                      e.target.value || null
                                    );
                                    setRoleUpdateStatus(
                                      `Updated team assignment for ${u.full_name}.`
                                    );
                                  } catch (err) {
                                    setRoleUpdateError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to update responsible team.'
                                    );
                                  } finally {
                                    setUpdatingUserId(null);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
                              >
                                <option value="">Unassigned</option>
                                {(supabaseRefs?.responsibleTeams || []).map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
        </div>
      )}

      {/* VIEW: CROSS-DEPARTMENT ROUTING SUITE */}
      {activeTab === 'routing' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Sub Navigation Bar */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
            <button
              type="button"
              onClick={() => setRoutingSubTab('rules')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                routingSubTab === 'rules'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Routing Rules &amp; Live Sandbox</span>
            </button>

            <button
              type="button"
              onClick={() => setRoutingSubTab('approvals')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                routingSubTab === 'approvals'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Reassignment Queue</span>
              {reassignmentRequests.filter((r) => r.status === 'Pending').length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-amber-400 text-slate-950">
                  {reassignmentRequests.filter((r) => r.status === 'Pending').length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setRoutingSubTab('analytics')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                routingSubTab === 'analytics'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Cross-Department Analytics</span>
            </button>
          </div>

          {/* Sub Tab Views */}
          {routingSubTab === 'rules' && <RoutingRulesManager />}
          {routingSubTab === 'approvals' && <ReassignmentApprovalsCard onNavigate={onNavigate} />}
          {routingSubTab === 'analytics' && <CrossDepartmentAnalytics />}
        </div>
      )}

      {/* MODAL 1: Declare Incident */}
      <DeclareIncidentModal
        isOpen={showIncidentModal}
        onClose={() => setShowIncidentModal(false)}
        defaultBlock={incidentDefaultBlock}
        complaints={complaints}
      />

      {/* MODAL 2: Reports & CSV Export */}
      <ReportsExportModal
        isOpen={showReportsModal}
        onClose={() => setShowReportsModal(false)}
        complaints={complaints}
      />
    </div>
  );
};
