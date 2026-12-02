import React, { useState } from 'react';
import {
  PlusCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  ArrowRight,
  ExternalLink,
  Building2,
  Sparkles,
  Inbox,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge, DemoDataBadge } from '../components/complaints/StatusBadge';
import { formatDate, timeAgo, getCategoryBadge } from '../utils/formatters';
import { Category, Status } from '../types';

interface StudentDashboardProps {
  onNavigate: (view: string, complaintId?: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ onNavigate }) => {
  const { currentUser, complaints, activeRole, currentTenant, isDataLoading, dataError } = useApp();
  const { isSupabaseMode } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'In Progress' | 'Awaiting Verification' | 'Resolved' | 'Reopened'>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | Category>('All');

  // Filter complaints reported by student or show all campus reports for community visibility
  const [viewScope, setViewScope] = useState<'mine' | 'dept' | 'all'>('mine');

  const filteredComplaints = complaints.filter((c) => {
    // Check view scope
    if (viewScope === 'mine' && currentUser?.id) {
      if (c.reportedBy.id !== currentUser.id && c.reportedBy.email !== currentUser.email) {
        return false;
      }
    } else if (viewScope === 'dept' && currentUser?.department) {
      if (c.department !== currentUser.department && c.assignedTo?.department !== currentUser.department) {
        return false;
      }
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.location.building.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q);
      if (!match) return false;
    }

    // Status filter
    if (statusFilter === 'Open' && !(c.status === 'Open' || c.status === 'Submitted' || c.status === 'Assigned')) {
      return false;
    }
    if (statusFilter === 'In Progress' && !(c.status === 'In Progress' || c.status === 'Accepted')) {
      return false;
    }
    if (statusFilter === 'Awaiting Verification' && !(c.status === 'Work Completed' || c.status === 'Student Verification')) {
      return false;
    }
    if (statusFilter === 'Resolved' && c.status !== 'Resolved') {
      return false;
    }
    if (statusFilter === 'Reopened' && c.status !== 'Reopened') {
      return false;
    }

    // Category filter
    if (categoryFilter !== 'All' && c.category !== categoryFilter) {
      return false;
    }

    return true;
  });

  // Calculate summary statistics
  const userComplaints = complaints.filter(
    (c) => c.reportedBy.id === currentUser?.id || c.reportedBy.email === currentUser?.email
  );

  const totalCount = userComplaints.length;
  const openCount = userComplaints.filter((c) => c.status === 'Open' || c.status === 'Submitted' || c.status === 'Assigned').length;
  const inProgressCount = userComplaints.filter((c) => c.status === 'In Progress' || c.status === 'Accepted').length;
  const awaitingVerificationCount = userComplaints.filter((c) => c.status === 'Work Completed' || c.status === 'Student Verification').length;
  const resolvedCount = userComplaints.filter((c) => c.status === 'Resolved').length;
  const reopenedCount = userComplaints.filter((c) => c.status === 'Reopened').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {dataError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {dataError}
        </div>
      )}
      {isSupabaseMode && isDataLoading && (
        <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold">
          Loading your complaints from Supabase...
        </div>
      )}
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black text-blue-700 mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Dashboard • {currentTenant.name}</span>
            <span className="text-slate-300">•</span>
            <span className="font-mono text-slate-500">{currentTenant.shortName}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Welcome back, {currentUser?.name || (activeRole === 'faculty' ? 'Faculty Member' : 'Student')}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
              {activeRole === 'faculty' ? 'Faculty Portal' : 'Student Portal'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {activeRole === 'faculty'
              ? 'Report classroom or lab equipment issues, monitor department tickets, and track campus repair progress.'
              : 'Track your campus reports, view AI diagnostic summaries, and verify completed fixes.'}
          </p>
        </div>

        <button
          onClick={() => onNavigate('report')}
          className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>Report a Problem</span>
        </button>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Complaints */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Reports
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Inbox className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
            {totalCount}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Logged by your student ID</span>
        </div>

        {/* Open Issues */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-600">
              Open Issues
            </span>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-sky-700 font-mono">
            {openCount}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Awaiting inspection dispatch</span>
        </div>

        {/* In Progress */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-600">
              In Progress
            </span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 font-mono">
            {inProgressCount}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Staff actively on-site</span>
        </div>

        {/* Resolved */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Resolved
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono">
            {resolvedCount}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Maintenance completed</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <div className="bg-slate-100 p-1 rounded-xl flex flex-wrap items-center gap-1 text-xs font-semibold">
              <button
                onClick={() => setViewScope('mine')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewScope === 'mine' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                {activeRole === 'faculty' ? 'My Reports' : 'My Complaints'} ({userComplaints.length})
              </button>
              {activeRole === 'faculty' && (
                <button
                  onClick={() => setViewScope('dept')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewScope === 'dept' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Dept Issues ({complaints.filter((c) => c.department === currentUser?.department).length})
                </button>
              )}
              <button
                onClick={() => setViewScope('all')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewScope === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                All Campus ({complaints.length})
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-0 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket, building, keyword..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
              />
            </div>

            {/* Quick Status Filter Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 max-w-full">
              {[
                { id: 'All', label: 'All', count: userComplaints.length },
                { id: 'Open', label: 'Open', count: openCount },
                { id: 'In Progress', label: 'In Progress', count: inProgressCount },
                { id: 'Awaiting Verification', label: 'Awaiting Verification', count: awaitingVerificationCount },
                { id: 'Resolved', label: 'Resolved', count: resolvedCount },
                { id: 'Reopened', label: 'Reopened', count: reopenedCount },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setStatusFilter(pill.id as any)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    statusFilter === pill.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {pill.label} ({pill.count})
                </button>
              ))}
            </div>

            {/* Category Select */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="All">All Categories</option>
              <option value="Network">Network</option>
              <option value="Electrical">Electrical</option>
              <option value="Plumbing">Plumbing</option>
              <option value="Sanitation">Sanitation</option>
              <option value="Hostel">Hostel</option>
              <option value="Laboratory">Laboratory</option>
              <option value="Security">Security</option>
              <option value="Transport">Transport</option>
              <option value="Infrastructure">Infrastructure</option>
            </select>
          </div>
        </div>

        {/* Complaints Table (Desktop) */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3 px-3">Ticket ID</th>
                <th className="py-3 px-3">Problem Title</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Assigned Department</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Created</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredComplaints.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                    No active complaints.
                  </td>
                </tr>
              ) : (
                filteredComplaints.map((c) => {
                  const catStyle = getCategoryBadge(c.category);

                  return (
                    <tr
                      key={c.id}
                      onClick={() => onNavigate('complaint-detail', c.id)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="font-mono font-bold text-blue-600">
                            #{c.id}
                          </span>
                          <DemoDataBadge isLiveDemo={c.isLiveDemo} size="sm" />
                        </div>
                      </td>

                      <td className="py-3 px-3 font-medium text-slate-900 max-w-xs truncate">
                        <span className="group-hover:text-blue-600 transition-colors">
                          {c.title}
                        </span>
                        <div className="text-[11px] text-slate-400 font-normal truncate">
                          {c.location.building} • {c.location.room}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${catStyle.badge}`}>
                          {c.category}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <PriorityBadge priority={c.priority} size="sm" />
                      </td>

                      <td className="py-3 px-3 text-slate-700 font-medium">
                        {c.department}
                      </td>

                      <td className="py-3 px-3">
                        <StatusBadge status={c.status} size="sm" />
                      </td>

                      <td className="py-3 px-3 text-slate-500 font-mono">
                        {timeAgo(c.createdAt)}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <span className="inline-flex items-center gap-1 text-blue-600 font-semibold group-hover:underline">
                          <span>View</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Complaints Mobile Cards View */}
        <div className="lg:hidden space-y-3 pt-2">
          {filteredComplaints.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-medium">
              No active complaints.
            </div>
          ) : (
            filteredComplaints.map((c) => {
              const catStyle = getCategoryBadge(c.category);

              return (
                <div
                  key={c.id}
                  onClick={() => onNavigate('complaint-detail', c.id)}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition-all cursor-pointer space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-blue-600">
                      #{c.id}
                    </span>
                    <StatusBadge status={c.status} size="sm" />
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {c.title}
                  </h4>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>{c.location.building} • {c.location.room}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${catStyle.badge}`}>
                      {c.category}
                    </span>
                    <PriorityBadge priority={c.priority} size="sm" />
                    <span className="text-[11px] text-slate-400 font-mono ml-auto">
                      {timeAgo(c.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
